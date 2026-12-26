import { useEffect, useRef } from 'react';
import { RhythmAudioEngine } from '../game/audioEngine';
import { JUDGMENT_WINDOWS } from '../game/chartGenerator';
import {
  getBeatMs,
  getLyricAtTime,
  getSectionAtTime,
} from '../game/songData';
import {
  type Difficulty,
  type GameMode,
  type GameStats,
  getHoldEndLane,
  getHoldLaneAtTime,
  type JudgmentType,
  LANE_COLORS,
  LANE_KEYS,
  LANE_LABELS,
  type Note,
  type SongTrack,
  type UserSettings,
} from '../game/types';

interface RhythmCanvasProps {
  audioEngine: RhythmAudioEngine;
  song: SongTrack;
  mode: GameMode;
  difficulty: Difficulty;
  notes: Note[];
  runId: number;
  settings: UserSettings;
  stageMotionRef: React.RefObject<HTMLDivElement | null>;
  flushStatsRef?: React.MutableRefObject<(() => GameStats) | null>;
  onStatsUpdate: (stats: GameStats) => void;
  onSectionChange: (sectionId: string, sectionMode: 'group' | 'cards', cardStep: number) => void;
  onRequestPause: () => void;
}

interface ActiveNote extends Note {
  state: 'pending' | 'holding' | 'hit' | 'missed';
  holdTickAtMs: number;
  holdLostAtMs: number | null;
  weight: number;
  holdCreditGiven: number;
  headJudged: boolean;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  decay: number;
  colorIdx: number;
  isHeart: boolean;
  isFlick?: boolean;
}

interface RingFX {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
  colorIdx: number;
  isFlick?: boolean;
}

interface AmbientStar {
  x: number;
  y: number;
  size: number;
  speed: number;
  alpha: number;
}

interface Layout3D {
  w: number;
  h: number;
  cx: number;
  horizonY: number;
  hitY: number;
  bottomY: number;
  topHalfW: number;
  hitHalfW: number;
  bottomHalfW: number;
}

const SCORE_ACC_POOL = 900_000;
const SCORE_COMBO_POOL = 100_000;
const SCORE_MAX = 1_000_000;

function getNoteScoreWeight(n: Note): number {
  if (n.flick) return 1.2;
  if (n.durationMs > 0) {
    return n.bendPoints && n.bendPoints.length > 0 ? 1.35 : 1.15;
  }
  return 1.0;
}

const JUDGMENT_ACC_WEIGHT: Record<JudgmentType, number> = {
  PERFECT: 1.0,
  GREAT: 0.8,
  GOOD: 0.5,
  MISS: 0,
};

const JUDGMENT_LABELS: Record<JudgmentType, string> = {
  PERFECT: 'MARVELOUS',
  GREAT: 'EXCELLENT',
  GOOD: 'GOOD',
  MISS: 'MISS',
};

const LANE_RGB: readonly [number, number, number][] = [
  [56, 189, 248], // Sky Blue
  [224, 242, 254], // Ice White
  [34, 211, 238], // Electric Aqua
  [165, 180, 252], // Periwinkle Iris
];

const LANE_DARK_EDGE: readonly string[] = [
  '#0369a1',
  '#7dd3fc',
  '#0e7490',
  '#4f46e5',
];

const LANE_BODY_RGB: readonly string[] = [
  'rgb(56, 189, 248)',
  'rgb(224, 242, 254)',
  'rgb(34, 211, 238)',
  'rgb(165, 180, 252)',
];

const MAX_PARTICLES = 120;
const MAX_RINGS = 24;
const MAX_RIBBON_STEPS = 32;
const MAX_VISIBLE_NOTES = 512;

// Reusable scratch buffers eliminate per-frame JS array allocations during 120fps rendering
const RIBBON_LEFT_X = new Float32Array(MAX_RIBBON_STEPS + 1);
const RIBBON_RIGHT_X = new Float32Array(MAX_RIBBON_STEPS + 1);
const RIBBON_MID_X = new Float32Array(MAX_RIBBON_STEPS + 1);
const RIBBON_Y = new Float32Array(MAX_RIBBON_STEPS + 1);
const RIBBON_SCALE = new Float32Array(MAX_RIBBON_STEPS + 1);
const VISIBLE_HOLD_IDXS = new Int32Array(MAX_VISIBLE_NOTES);
const VISIBLE_NOTE_IDXS = new Int32Array(MAX_VISIBLE_NOTES);

interface CachedGradients {
  deckGrad: CanvasGradient;
  feverGrad: CanvasGradient;
  laneBeamGrads: CanvasGradient[];
  judgmentGrads: Record<JudgmentType, CanvasGradient>;
}

/** Exact optical pinhole perspective projection: u=0 horizon -> u=1 judgment line */
const PERSPECTIVE_DEPTH = 4.2;
function projectDepth(u: number): number {
  const clamped = Math.max(-0.12, Math.min(1.22, u));
  const z = PERSPECTIVE_DEPTH - clamped * (PERSPECTIVE_DEPTH - 1);
  const inv = 1 / Math.max(0.28, z);
  const invFar = 1 / PERSPECTIVE_DEPTH;
  const invNear = 1;
  return (inv - invFar) / (invNear - invFar);
}

/** Computes horizontal lane bounds at projected depth p (0 at horizon, 1 at judgment line). Supports float lanes for smooth curves! */
function laneQuadAtDepth(layout: Layout3D, lane: number, p: number) {
  const y = layout.horizonY + (layout.hitY - layout.horizonY) * p;
  const halfW = layout.topHalfW + (layout.hitHalfW - layout.topHalfW) * p;
  const fullW = halfW * 2;
  const leftEdge = layout.cx - halfW;
  const x0 = leftEdge + (fullW * lane) / 4;
  const x1 = leftEdge + (fullW * (lane + 1)) / 4;
  return { x0, x1, y, halfW, scale: 0.16 + 0.84 * Math.max(0, p) };
}

/** Returns true if any currently pressed lane covers the hold's continuous position. */
function isHoldCovered(n: ActiveNote, chartTimeMs: number, pressed: boolean[]): boolean {
  const curLane = getHoldLaneAtTime(n, chartTimeMs);
  const isCurved = !!n.bendPoints && n.bendPoints.length > 0;
  const tol = isCurved ? 0.92 : 0.45;
  for (let lane = 0; lane < 4; lane++) {
    if (!pressed[lane]) continue;
    if (Math.abs(lane - curLane) <= tol) return true;
  }
  return false;
}

/**
 * Pre-baked offscreen glow sprites eliminate expensive CPU ctx.shadowBlur calls
 * during the render loop, unlocking silky-smooth 120–240 FPS performance!
 */
interface GlowSprites {
  halos: HTMLCanvasElement[];
  stars: HTMLCanvasElement[];
  flickHalo: HTMLCanvasElement;
  flickStar: HTMLCanvasElement;
}

function createGlowSprites(): GlowSprites {
  const halos = LANE_RGB.map(([r, g, b]) => {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 64;
    const gctx = c.getContext('2d')!;
    const grad = gctx.createRadialGradient(64, 32, 4, 64, 32, 58);
    grad.addColorStop(0, `rgba(${r},${g},${b},0.85)`);
    grad.addColorStop(0.45, `rgba(${r},${g},${b},0.28)`);
    grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
    gctx.fillStyle = grad;
    gctx.fillRect(0, 0, 128, 64);
    return c;
  });

  const stars = LANE_RGB.map(([r, g, b]) => {
    const c = document.createElement('canvas');
    c.width = 40;
    c.height = 40;
    const sctx = c.getContext('2d')!;
    const grad = sctx.createRadialGradient(20, 20, 1, 20, 20, 18);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.35, `rgba(${r},${g},${b},0.75)`);
    grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
    sctx.fillStyle = grad;
    sctx.fillRect(0, 0, 40, 40);
    return c;
  });

  // Warm cream-gold glow sprite dedicated to upward-swipe FLICK notes
  const flickHalo = document.createElement('canvas');
  flickHalo.width = 128;
  flickHalo.height = 64;
  const fhctx = flickHalo.getContext('2d')!;
  const fhGrad = fhctx.createRadialGradient(64, 32, 4, 64, 32, 58);
  fhGrad.addColorStop(0, 'rgba(254, 240, 138, 0.96)');
  fhGrad.addColorStop(0.45, 'rgba(251, 191, 36, 0.42)');
  fhGrad.addColorStop(1, 'rgba(251, 191, 36, 0)');
  fhctx.fillStyle = fhGrad;
  fhctx.fillRect(0, 0, 128, 64);

  const flickStar = document.createElement('canvas');
  flickStar.width = 40;
  flickStar.height = 40;
  const fsctx = flickStar.getContext('2d')!;
  const fsGrad = fsctx.createRadialGradient(20, 20, 1, 20, 20, 18);
  fsGrad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  fsGrad.addColorStop(0.35, 'rgba(253, 224, 71, 0.92)');
  fsGrad.addColorStop(1, 'rgba(245, 158, 11, 0)');
  fsctx.fillStyle = fsGrad;
  fsctx.fillRect(0, 0, 40, 40);

  return { halos, stars, flickHalo, flickStar };
}

export function RhythmCanvas({
  audioEngine,
  song,
  mode,
  difficulty,
  notes,
  runId,
  settings,
  stageMotionRef,
  flushStatsRef,
  onStatsUpdate,
  onSectionChange,
  onRequestPause,
}: RhythmCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const spritesRef = useRef<GlowSprites | null>(null);

  const songRef = useRef(song);
  const modeRef = useRef(mode);
  const difficultyRef = useRef(difficulty);
  const settingsRef = useRef(settings);
  const onStatsRef = useRef(onStatsUpdate);
  const onSectionRef = useRef(onSectionChange);
  const onPauseRef = useRef(onRequestPause);

  songRef.current = song;
  modeRef.current = mode;
  difficultyRef.current = difficulty;
  settingsRef.current = settings;
  onStatsRef.current = onStatsUpdate;
  onSectionRef.current = onSectionChange;
  onPauseRef.current = onRequestPause;

  const stateRef = useRef({
    activeNotes: [] as ActiveNote[],
    lanePressed: [false, false, false, false],
    keyPressed: [false, false, false, false],
    laneFlash: [0, 0, 0, 0],
    pointerLaneMap: new Map<number, number>(),
    pointerStartY: new Map<number, number>(),
    pointerCurY: new Map<number, number>(),
    pointerFlicked: new Set<number>(),
    score: 0,
    combo: 0,
    maxCombo: 0,
    perfect: 0,
    great: 0,
    good: 0,
    miss: 0,
    life: 100,
    judgedCount: 0,
    accSum: 0,
    totalNoteWeight: 1,
    accScoreSum: 0,
    comboScoreSum: 0,
    comboRampTarget: 25,
    lastJudgment: null as JudgmentType | null,
    lastJudgmentAt: -9999,
    lastDeltaMs: 0,
    shakePower: 0,
    comboPop: 0,
    beatGlow: 0,
    particles: [] as Particle[],
    rings: [] as RingFX[],
    stars: [] as AmbientStar[],
    lastHudEmit: 0,
    lastSectionKey: '',
    lastCssWrite: 0,
    firstLiveIdx: 0,
    prevFever: false,
  });

  // Clean reset when runId or notes change
  useEffect(() => {
    const s = stateRef.current;
    let totalWeight = 0;
    s.activeNotes = notes.map((n) => {
      const weight = getNoteScoreWeight(n);
      totalWeight += weight;
      return {
        ...n,
        state: 'pending',
        holdTickAtMs: n.timeMs + 90,
        holdLostAtMs: null,
        weight,
        holdCreditGiven: 0,
        headJudged: false,
      };
    });
    s.totalNoteWeight = Math.max(1, totalWeight);
    s.accScoreSum = 0;
    s.comboScoreSum = 0;
    s.comboRampTarget = Math.max(15, Math.min(40, Math.round(notes.length * 0.12)));
    s.firstLiveIdx = 0;
    s.prevFever = false;
    s.lanePressed = [false, false, false, false];
    s.keyPressed = [false, false, false, false];
    s.laneFlash = [0, 0, 0, 0];
    s.pointerLaneMap.clear();
    s.score = 0;
    s.combo = 0;
    s.maxCombo = 0;
    s.perfect = 0;
    s.great = 0;
    s.good = 0;
    s.miss = 0;
    s.life = 100;
    s.judgedCount = 0;
    s.accSum = 0;
    s.lastJudgment = null;
    s.lastJudgmentAt = -9999;
    s.lastDeltaMs = 0;
    s.shakePower = 0;
    s.comboPop = 0;
    s.beatGlow = 0;
    s.particles = [];
    s.rings = [];
    s.lastHudEmit = 0;
    s.lastSectionKey = '';

    onStatsRef.current({
      score: 0,
      combo: 0,
      maxCombo: 0,
      perfect: 0,
      great: 0,
      good: 0,
      miss: 0,
      accuracy: 100,
      life: 100,
      lastJudgment: null,
      lastDeltaMs: 0,
      fever: false,
      totalNotes: notes.length,
      progress: 0,
      sectionLabel: 'Intro',
      currentLyric: null,
    });
  }, [notes, runId]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    // Standard alpha 2D context avoids desynchronized tearing over HTML backdrop images
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    if (!spritesRef.current) {
      spritesRef.current = createGlowSprites();
    }
    const sprites = spritesRef.current;

    if (stateRef.current.stars.length === 0) {
      for (let i = 0; i < 36; i++) {
        stateRef.current.stars.push({
          x: Math.random(),
          y: Math.random(),
          size: 4 + Math.random() * 8,
          speed: 0.02 + Math.random() * 0.05,
          alpha: 0.14 + Math.random() * 0.36,
        });
      }
    }

    const computeLayout = (w: number, h: number): Layout3D => {
      const isNarrow = w < 720;
      const cx = w / 2;
      const horizonY = h * (isNarrow ? 0.1 : 0.075);
      const hitY = h * (isNarrow ? 0.78 : 0.79);
      const bottomY = h + 6;
      // Enlarged 3D trapezoid keys arena for comfortable, spacious tapping
      const topHalfW = isNarrow ? Math.min(68, w * 0.16) : Math.min(108, Math.max(68, w * 0.072));
      const hitHalfW = isNarrow
        ? Math.min(w * 0.49, 320)
        : Math.min(w * 0.44, Math.max(360, h * 0.58));
      // Extend outer side rails optically to the bottom viewport edge
      const slope = (hitHalfW - topHalfW) / Math.max(1, hitY - horizonY);
      const bottomHalfW = topHalfW + slope * (bottomY - horizonY);
      return { w, h, cx, horizonY, hitY, bottomY, topHalfW, hitHalfW, bottomHalfW };
    };

    const spawnBurst = (
      x: number,
      y: number,
      lane: number,
      judgment: JudgmentType,
      reduced: boolean,
      isFlick = false
    ) => {
      const s = stateRef.current;
      if (s.rings.length < MAX_RINGS) {
        s.rings.push({
          x,
          y,
          radius: 14,
          maxRadius: isFlick ? 104 : judgment === 'PERFECT' ? 84 : 58,
          alpha: isFlick ? 1 : judgment === 'PERFECT' ? 0.9 : 0.65,
          colorIdx: lane,
          isFlick,
        });
      }

      const count = reduced ? 4 : isFlick ? 14 : judgment === 'PERFECT' ? 12 : judgment === 'GREAT' ? 8 : 4;
      const room = MAX_PARTICLES - s.particles.length;
      const actual = Math.min(count, Math.max(0, room));
      for (let i = 0; i < actual; i++) {
        const angle = isFlick
          ? -Math.PI / 2 + (Math.random() - 0.5) * 1.15
          : (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.35;
        const speed = isFlick
          ? 240 + Math.random() * 260
          : 130 + Math.random() * (judgment === 'PERFECT' ? 280 : 180);
        s.particles.push({
          x: x + (isFlick ? (Math.random() - 0.5) * 32 : 0),
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - (isFlick ? 160 : 95),
          size: isFlick ? 9 + Math.random() * 10 : judgment === 'PERFECT' ? 8 + Math.random() * 10 : 6 + Math.random() * 7,
          alpha: 1,
          decay: isFlick ? 1.7 + Math.random() * 0.8 : 1.9 + Math.random() * 1.1,
          colorIdx: lane,
          isHeart: !isFlick && i % 4 === 0,
          isFlick,
        });
      }
    };

    let cachedW = 0;
    let cachedH = 0;
    let cachedLeft = 0;
    let cachedLayout: Layout3D = computeLayout(1, 1);
    let cachedGrads: CachedGradients | null = null;

    const buildGradients = (layout: Layout3D): CachedGradients => {
      const deckGrad = ctx.createLinearGradient(0, layout.horizonY, 0, layout.bottomY);
      deckGrad.addColorStop(0, 'rgba(6, 16, 36, 0.20)');
      deckGrad.addColorStop(0.32, 'rgba(8, 22, 48, 0.54)');
      deckGrad.addColorStop(0.82, 'rgba(5, 14, 34, 0.72)');
      deckGrad.addColorStop(1, 'rgba(3, 9, 24, 0.86)');

      const feverGrad = ctx.createLinearGradient(0, layout.bottomY, 0, layout.horizonY);
      feverGrad.addColorStop(0, 'rgba(56, 189, 248, 0.24)');
      feverGrad.addColorStop(0.55, 'rgba(165, 180, 252, 0.08)');
      feverGrad.addColorStop(1, 'rgba(244, 114, 182, 0.04)');

      const laneBeamGrads = LANE_RGB.map(([r, g, b]) => {
        const gBeam = ctx.createLinearGradient(0, layout.hitY, 0, layout.horizonY);
        gBeam.addColorStop(0, `rgba(${r},${g},${b},1)`);
        gBeam.addColorStop(0.65, `rgba(${r},${g},${b},0.16)`);
        gBeam.addColorStop(1, `rgba(${r},${g},${b},0)`);
        return gBeam;
      });

      const mkJGrad = (c0: string, c1: string, c2?: string) => {
        const jg = ctx.createLinearGradient(-68, 0, 68, 0);
        jg.addColorStop(0, c0);
        if (c2) {
          jg.addColorStop(0.5, c1);
          jg.addColorStop(1, c2);
        } else {
          jg.addColorStop(1, c1);
        }
        return jg;
      };

      const judgmentGrads: Record<JudgmentType, CanvasGradient> = {
        PERFECT: mkJGrad('#7dd3fc', '#ffffff', '#f9a8d4'),
        GREAT: mkJGrad('#38bdf8', '#e0f2fe'),
        GOOD: mkJGrad('#a5b4fc', '#e0e7ff'),
        MISS: mkJGrad('#fb7185', '#fda4af'),
      };

      return { deckGrad, feverGrad, laneBeamGrads, judgmentGrads };
    };

    const recomputeScore = () => {
      const s = stateRef.current;
      const accScore = (s.accScoreSum / s.totalNoteWeight) * SCORE_ACC_POOL;
      const comboScore = (s.comboScoreSum / s.totalNoteWeight) * SCORE_COMBO_POOL;
      s.score = Math.min(SCORE_MAX, Math.round(accScore + comboScore));
    };

    const awardHoldFraction = (n: ActiveNote, targetFrac: number) => {
      const s = stateRef.current;
      const holdBudget = n.weight * 0.3;
      const nextCredit = Math.min(holdBudget, holdBudget * Math.max(0, Math.min(1, targetFrac)));
      const delta = nextCredit - n.holdCreditGiven;
      if (delta <= 0) return;
      n.holdCreditGiven = nextCredit;
      s.accScoreSum += delta;
      // Steady combo contribution during held ribbons
      const comboRatio = Math.min(1, 0.4 + (s.combo / s.comboRampTarget) * 0.6);
      s.comboScoreSum += delta * comboRatio;
      recomputeScore();
    };

    const registerJudgment = (
      judgment: JudgmentType,
      deltaMs: number,
      lane: number,
      note: ActiveNote
    ) => {
      const s = stateRef.current;
      const isFlick = !!note.flick;
      const isHold = note.durationMs > 0;
      const headBudget = isHold ? note.weight * 0.7 : note.weight;

      note.headJudged = true;
      s.judgedCount += 1;
      s.accSum += JUDGMENT_ACC_WEIGHT[judgment];
      s.lastJudgment = judgment;
      s.lastJudgmentAt = performance.now();
      s.lastDeltaMs = deltaMs;

      if (judgment === 'MISS') {
        s.miss += 1;
        s.combo = 0;
        s.life = Math.max(8, s.life - 5.5);
        if (!settingsRef.current.reducedEffects) {
          s.shakePower = Math.max(s.shakePower, 4);
        }
      } else {
        if (judgment === 'PERFECT') {
          s.perfect += 1;
          s.life = Math.min(100, s.life + (isFlick ? 2.4 : 1.8));
        } else if (judgment === 'GREAT') {
          s.great += 1;
          s.life = Math.min(100, s.life + (isFlick ? 1.3 : 0.9));
        } else {
          s.good += 1;
          s.life = Math.min(100, s.life + 0.35);
        }
        s.combo += 1;
        if (s.combo > s.maxCombo) s.maxCombo = s.combo;

        const jWeight = JUDGMENT_ACC_WEIGHT[judgment];
        s.accScoreSum += headBudget * jWeight;
        // Forgiving, balanced combo contribution: rewards long streaks without crushing a 90%+ run after 1 miss
        const comboRatio = Math.min(1, 0.4 + (s.combo / s.comboRampTarget) * 0.6);
        s.comboScoreSum += headBudget * comboRatio * (judgment === 'GOOD' ? 0.75 : 1);
        recomputeScore();

        s.comboPop = isFlick ? 1.25 : 1;
        if (!settingsRef.current.reducedEffects && (judgment === 'PERFECT' || isFlick)) {
          s.shakePower = Math.max(s.shakePower, isFlick ? 2.8 : 1.5);
        }

        const q = laneQuadAtDepth(cachedLayout, lane, 1);
        spawnBurst(
          (q.x0 + q.x1) / 2,
          cachedLayout.hitY,
          lane,
          judgment,
          settingsRef.current.reducedEffects,
          isFlick
        );
        // Trigger loud punchy hi-hat on FLICK notes; boosted crisp hi-hat on normal taps
        audioEngine.playHitSound(judgment, lane, isFlick);
      }
    };

    const buildStatsSnapshot = (songTimeMs: number): GameStats => {
      const s = stateRef.current;
      const curSong = songRef.current;
      const accuracy = s.judgedCount > 0 ? (s.accSum / s.judgedCount) * 100 : 100;
      const section = getSectionAtTime(curSong, songTimeMs);
      const lyric = getLyricAtTime(curSong, songTimeMs);
      const dur = audioEngine.getDurationMs() || curSong.durationMs;
      return {
        score: s.score,
        combo: s.combo,
        maxCombo: s.maxCombo,
        perfect: s.perfect,
        great: s.great,
        good: s.good,
        miss: s.miss,
        accuracy,
        life: s.life,
        lastJudgment: s.lastJudgment,
        lastDeltaMs: s.lastDeltaMs,
        fever: s.combo >= 30,
        totalNotes: s.activeNotes.length,
        progress: Math.max(0, Math.min(1, songTimeMs / dur)),
        sectionLabel: section.label,
        currentLyric: lyric?.text ?? null,
      };
    };

    if (flushStatsRef) {
      flushStatsRef.current = () => {
        const snapshot = buildStatsSnapshot(audioEngine.getCurrentTimeMs());
        onStatsRef.current(snapshot);
        return snapshot;
      };
    }

    const emitHud = (songTimeMs: number, force = false) => {
      const now = performance.now();
      const s = stateRef.current;
      const feverNow = s.combo >= 30;
      const feverFlipped = feverNow !== s.prevFever;
      if (!force && !feverFlipped && now - s.lastHudEmit < 120) return;
      s.lastHudEmit = now;
      s.prevFever = feverNow;

      const curSong = songRef.current;
      const section = getSectionAtTime(curSong, songTimeMs);
      const cardStep = Math.floor(Math.max(0, songTimeMs) / 6400) % 4;
      const sectionKey = `${section.id}:${cardStep}`;
      if (sectionKey !== s.lastSectionKey) {
        s.lastSectionKey = sectionKey;
        onSectionRef.current(section.id, section.mode, cardStep);
      }

      onStatsRef.current(buildStatsSnapshot(songTimeMs));
    };

    const syncLanePressed = () => {
      const s = stateRef.current;
      for (let l = 0; l < 4; l++) {
        let held = s.keyPressed[l];
        if (!held) {
          for (const pl of s.pointerLaneMap.values()) {
            if (pl === l) {
              held = true;
              break;
            }
          }
        }
        s.lanePressed[l] = held;
      }
    };

    const judgeCandidate = (candidate: ActiveNote, lane: number, nowMs: number) => {
      const win = JUDGMENT_WINDOWS[difficultyRef.current];
      const delta = nowMs - candidate.timeMs;
      const abs = Math.abs(delta);
      let judgment: JudgmentType = 'MISS';
      if (abs <= win.perfect) judgment = 'PERFECT';
      else if (abs <= win.great) judgment = 'GREAT';
      else if (abs <= win.good) judgment = 'GOOD';

      if (candidate.durationMs > 0 && judgment !== 'MISS') {
        candidate.state = 'holding';
        candidate.holdTickAtMs = nowMs + 105;
        candidate.holdLostAtMs = null;
      } else {
        candidate.state = judgment === 'MISS' ? 'missed' : 'hit';
      }

      registerJudgment(judgment, Math.round(delta), lane, candidate);
      // Force immediate HUD update only on MISS; otherwise let the 120ms throttle handle it smoothly
      emitHud(audioEngine.getCurrentTimeMs(), judgment === 'MISS');
    };

    const findPendingInLane = (lane: number, nowMs: number, flickOnly = false): ActiveNote | null => {
      const s = stateRef.current;
      const win = JUDGMENT_WINDOWS[difficultyRef.current];
      let candidate: ActiveNote | null = null;
      let bestAbs = Infinity;
      for (let i = s.firstLiveIdx; i < s.activeNotes.length; i++) {
        const n = s.activeNotes[i];
        if (n.lane !== lane || n.state !== 'pending') continue;
        if (flickOnly && !n.flick) continue;
        const delta = nowMs - n.timeMs;
        if (delta < -win.miss) break;
        const abs = Math.abs(delta);
        if (abs <= win.miss && abs < bestAbs) {
          bestAbs = abs;
          candidate = n;
        }
      }
      return candidate;
    };

    const handleLaneDown = (lane: number, fromPointer = false) => {
      const s = stateRef.current;
      syncLanePressed();
      s.lanePressed[lane] = true;
      s.laneFlash[lane] = 1;
      if (modeRef.current !== 'PLAYING') return;

      const nowMs = audioEngine.getCurrentTimeMs() - settingsRef.current.audioOffsetMs;
      const candidate = findPendingInLane(lane, nowMs, false);
      if (!candidate) return;

      // On touch/mouse, wait for upward swipe gesture to trigger FLICK ("tuts petik geser ke atas")
      if (fromPointer && candidate.flick) {
        return;
      }

      judgeCandidate(candidate, lane, nowMs);
    };

    const handleLaneUp = (lane: number) => {
      const s = stateRef.current;
      syncLanePressed();
      if (modeRef.current !== 'PLAYING') return;

      const nowMs = audioEngine.getCurrentTimeMs() - settingsRef.current.audioOffsetMs;
      for (let i = s.firstLiveIdx; i < s.activeNotes.length; i++) {
        const n = s.activeNotes[i];
        if (n.timeMs > nowMs + 50) break;
        if (n.state !== 'holding') continue;
        const isCurved = !!n.bendPoints && n.bendPoints.length > 0;
        if (isCurved) {
          // Curved holds use smooth grace window inside RAF so switching lanes (D->F / drag) never drops prematurely!
          if (!isHoldCovered(n, nowMs, s.lanePressed)) {
            const endMs = n.timeMs + n.durationMs;
            if (nowMs >= endMs - 165) {
              n.state = 'hit';
              awardHoldFraction(n, 1);
              const endLane = getHoldEndLane(n);
              const q = laneQuadAtDepth(cachedLayout, endLane, 1);
              spawnBurst((q.x0 + q.x1) / 2, cachedLayout.hitY, endLane, 'PERFECT', settingsRef.current.reducedEffects);
            } else if (n.holdLostAtMs === null) {
              n.holdLostAtMs = nowMs;
            }
          }
          continue;
        }
        if (n.lane === lane && !s.lanePressed[lane]) {
          const endMs = n.timeMs + n.durationMs;
          if (nowMs >= endMs - 140) {
            n.state = 'hit';
            awardHoldFraction(n, 1);
            const q = laneQuadAtDepth(cachedLayout, lane, 1);
            spawnBurst((q.x0 + q.x1) / 2, cachedLayout.hitY, lane, 'GREAT', settingsRef.current.reducedEffects);
          } else {
            n.state = 'missed';
            s.combo = 0;
            s.life = Math.max(8, s.life - 4);
            emitHud(audioEngine.getCurrentTimeMs(), true);
          }
          break;
        }
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.key === 'Escape' && modeRef.current === 'PLAYING') {
        e.preventDefault();
        onPauseRef.current();
        return;
      }
      const lane = LANE_KEYS.indexOf(e.key.toLowerCase());
      if (lane !== -1 && (modeRef.current === 'PLAYING' || modeRef.current === 'COUNTDOWN')) {
        e.preventDefault();
        stateRef.current.keyPressed[lane] = true;
        handleLaneDown(lane);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const lane = LANE_KEYS.indexOf(e.key.toLowerCase());
      if (lane !== -1) {
        stateRef.current.keyPressed[lane] = false;
        handleLaneUp(lane);
      }
    };

    const resolveLaneFromPointer = (clientX: number): number => {
      const localX = clientX - cachedLeft - (cachedLayout.cx - cachedLayout.hitHalfW);
      const lane = Math.floor((localX / (cachedLayout.hitHalfW * 2)) * 4);
      if (lane < 0) return 0;
      if (lane > 3) return 3;
      return lane;
    };

    const onPointerDown = (e: PointerEvent) => {
      if (modeRef.current !== 'PLAYING' && modeRef.current !== 'COUNTDOWN') return;
      const lane = resolveLaneFromPointer(e.clientX);
      const s = stateRef.current;
      s.pointerLaneMap.set(e.pointerId, lane);
      s.pointerStartY.set(e.pointerId, e.clientY);
      s.pointerCurY.set(e.pointerId, e.clientY);
      s.pointerFlicked.delete(e.pointerId);
      handleLaneDown(lane, true);
    };

    const onPointerMove = (e: PointerEvent) => {
      const s = stateRef.current;
      const prevLane = s.pointerLaneMap.get(e.pointerId);
      if (prevLane === undefined) return;
      const nextLane = resolveLaneFromPointer(e.clientX);
      s.pointerCurY.set(e.pointerId, e.clientY);
      const startY = s.pointerStartY.get(e.pointerId) ?? e.clientY;
      const upwardDelta = startY - e.clientY;

      // Detect upward swipe/flick gesture ("tuts petik geser ke atas")
      if (
        modeRef.current === 'PLAYING' &&
        !s.pointerFlicked.has(e.pointerId) &&
        upwardDelta >= 14
      ) {
        const nowMs = audioEngine.getCurrentTimeMs() - settingsRef.current.audioOffsetMs;
        const flickCandidate =
          findPendingInLane(nextLane, nowMs, true) ?? findPendingInLane(prevLane, nowMs, true);
        if (flickCandidate) {
          s.pointerFlicked.add(e.pointerId);
          s.laneFlash[flickCandidate.lane] = 1;
          judgeCandidate(flickCandidate, flickCandidate.lane, nowMs);
        }
      }

      if (nextLane === prevLane) return;
      s.pointerLaneMap.set(e.pointerId, nextLane);
      syncLanePressed();
      s.laneFlash[nextLane] = Math.max(s.laneFlash[nextLane], 0.85);
      // Also allow dragging smoothly onto an active curving hold without dropping it
      const nowMs = audioEngine.getCurrentTimeMs() - settingsRef.current.audioOffsetMs;
      for (let i = s.firstLiveIdx; i < s.activeNotes.length; i++) {
        const n = s.activeNotes[i];
        if (n.timeMs > nowMs + 50) break;
        if (n.state === 'holding' && isHoldCovered(n, nowMs, s.lanePressed)) {
          n.holdLostAtMs = null;
        }
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      const s = stateRef.current;
      const lane = s.pointerLaneMap.get(e.pointerId);
      if (lane !== undefined) {
        // Forgive tiny brisk upward flicks lifted quickly on mobile/trackpad
        const startY = s.pointerStartY.get(e.pointerId) ?? e.clientY;
        if (
          modeRef.current === 'PLAYING' &&
          !s.pointerFlicked.has(e.pointerId) &&
          startY - e.clientY >= 8
        ) {
          const nowMs = audioEngine.getCurrentTimeMs() - settingsRef.current.audioOffsetMs;
          const flickCandidate = findPendingInLane(lane, nowMs, true);
          if (flickCandidate) {
            judgeCandidate(flickCandidate, lane, nowMs);
          }
        }
        s.pointerLaneMap.delete(e.pointerId);
        s.pointerStartY.delete(e.pointerId);
        s.pointerCurY.delete(e.pointerId);
        s.pointerFlicked.delete(e.pointerId);
        handleLaneUp(lane);
      }
    };

    const onBlur = () => {
      const s = stateRef.current;
      s.keyPressed = [false, false, false, false];
      s.lanePressed = [false, false, false, false];
      s.pointerLaneMap.clear();
      s.pointerStartY.clear();
      s.pointerCurY.clear();
      s.pointerFlicked.clear();
      if (modeRef.current === 'PLAYING') onPauseRef.current();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);

    const updateRectLeft = () => {
      cachedLeft = canvas.getBoundingClientRect().left;
    };

    const resize = () => {
      cachedW = canvas.clientWidth;
      cachedH = canvas.clientHeight;
      const dprCap = cachedW * cachedH > 1_100_000 ? 1.5 : 2;
      const dpr = Math.min(window.devicePixelRatio || 1, dprCap);
      canvas.width = Math.round(cachedW * dpr);
      canvas.height = Math.round(cachedH * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cachedLayout = computeLayout(cachedW, cachedH);
      cachedGrads = buildGradients(cachedLayout);
      updateRectLeft();
    };
    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('scroll', updateRectLeft, { passive: true });

    let rafId = 0;
    let prevTs = performance.now();

    const frame = (ts: number) => {
      rafId = requestAnimationFrame(frame);
      // Delta-time normalized strictly so 60Hz, 120Hz, and 240Hz run identically!
      const dt = Math.min(0.05, Math.max(0.001, (ts - prevTs) / 1000));
      prevTs = ts;

      const w = cachedW;
      const h = cachedH;
      if (w === 0 || h === 0 || !cachedGrads) return;

      const layout = cachedLayout;
      const grads = cachedGrads;
      const s = stateRef.current;
      const cfg = settingsRef.current;
      const curMode = modeRef.current;

      const rawSongMs = audioEngine.getCurrentTimeMs();
      const chartTimeMs = rawSongMs - cfg.audioOffsetMs;
      const visuals = audioEngine.getAudioVisuals();
      const fever = s.combo >= 30;
      const reduced = cfg.reducedEffects;

      // Travel time scaled naturally for 3D perspective depth
      const approachMs = Math.max(420, Math.min(1850, 2450 / (0.88 + cfg.noteSpeed * 0.56)));

      const curSong = songRef.current;
      const songBeatMs = getBeatMs(curSong);
      const songFirstBeatMs = curSong.firstBeatMs;

      const beatFrac =
        (((rawSongMs - songFirstBeatMs) % songBeatMs) + songBeatMs) % songBeatMs / songBeatMs;
      const metronomePulse = curMode === 'PLAYING' ? Math.pow(1 - beatFrac, 3) : 0;
      const beatPulse = Math.max(visuals.bass, metronomePulse * 0.5);
      s.beatGlow += (beatPulse - s.beatGlow) * Math.min(1, dt * 16);

      // Update background beat scale & glow purely via CSS variables (zero React re-renders!)
      if (stageMotionRef.current && ts - s.lastCssWrite > 14) {
        s.lastCssWrite = ts;
        const scaleVal = reduced || curMode !== 'PLAYING' ? 1 : 1 + s.beatGlow * 0.026;
        const glowVal =
          curMode !== 'PLAYING'
            ? Math.min(0.45, 0.28 * cfg.neonIntensity)
            : Math.min(0.88, (0.24 + s.beatGlow * 0.34 + (fever ? 0.16 : 0)) * cfg.neonIntensity);
        stageMotionRef.current.style.setProperty('--beat-scale', scaleVal.toFixed(4));
        stageMotionRef.current.style.setProperty('--beat-glow', glowVal.toFixed(3));
      }

      // Advance monotonic cursor past permanently finished notes for O(visible) scanning
      const notesArr = s.activeNotes;
      const notesLen = notesArr.length;
      while (
        s.firstLiveIdx < notesLen &&
        (notesArr[s.firstLiveIdx].state === 'hit' || notesArr[s.firstLiveIdx].state === 'missed')
      ) {
        s.firstLiveIdx++;
      }

      // Check missed notes & hold ticks (windowed from firstLiveIdx!)
      if (curMode === 'PLAYING') {
        const win = JUDGMENT_WINDOWS[difficultyRef.current];
        for (let i = s.firstLiveIdx; i < notesLen; i++) {
          const n = notesArr[i];
          if (n.state === 'pending') {
            if (chartTimeMs - n.timeMs > win.miss) {
              n.state = 'missed';
              registerJudgment('MISS', 0, n.lane, n);
            } else if (n.timeMs - chartTimeMs > approachMs * 1.4) {
              break;
            }
          } else if (n.state === 'holding') {
            const endMs = n.timeMs + n.durationMs;
            const isCurved = !!n.bendPoints && n.bendPoints.length > 0;
            const covered = isHoldCovered(n, chartTimeMs, s.lanePressed);

            if (covered) {
              n.holdLostAtMs = null;
            } else if (chartTimeMs < endMs - 165) {
              if (n.holdLostAtMs === null) {
                n.holdLostAtMs = chartTimeMs;
              }
              const graceMs = isCurved ? 220 : 120;
              if (chartTimeMs - n.holdLostAtMs > graceMs) {
                n.state = 'missed';
                s.combo = 0;
                s.life = Math.max(8, s.life - 4);
                continue;
              }
            }

            const curFloatLane = getHoldLaneAtTime(n, chartTimeMs);
            const curColorIdx = Math.max(0, Math.min(3, Math.round(curFloatLane)));
            if (isCurved && covered) {
              s.laneFlash[curColorIdx] = Math.max(s.laneFlash[curColorIdx], 0.52);
            }

            if (chartTimeMs >= n.holdTickAtMs) {
              n.holdTickAtMs += 105;
              const holdFrac = Math.min(0.95, (chartTimeMs - n.timeMs) / Math.max(1, n.durationMs));
              awardHoldFraction(n, holdFrac);
              if (!reduced && s.particles.length < MAX_PARTICLES) {
                const q = laneQuadAtDepth(layout, curFloatLane, 1);
                s.particles.push({
                  x: (q.x0 + q.x1) / 2 + (Math.random() - 0.5) * (q.x1 - q.x0) * 0.35,
                  y: layout.hitY,
                  vx: (Math.random() - 0.5) * 90,
                  vy: -135 - Math.random() * 115,
                  size: (isCurved ? 8.5 : 7) + Math.random() * 6,
                  alpha: 0.94,
                  decay: 2.7,
                  colorIdx: curColorIdx,
                  isHeart: isCurved && Math.random() < 0.35,
                });
              }
            }
            if (chartTimeMs >= endMs) {
              n.state = 'hit';
              awardHoldFraction(n, 1);
              const endLane = getHoldEndLane(n);
              const q = laneQuadAtDepth(layout, endLane, 1);
              spawnBurst((q.x0 + q.x1) / 2, layout.hitY, endLane, 'GREAT', reduced);
            }
          }
        }
        emitHud(rawSongMs);
      }

      // Exponential dt-independent FX decay
      s.shakePower *= Math.pow(0.001, dt);
      if (s.shakePower < 0.05) s.shakePower = 0;
      s.comboPop = Math.max(0, s.comboPop - dt * 5.6);
      for (let i = 0; i < 4; i++) {
        s.laneFlash[i] = Math.max(0, s.laneFlash[i] - dt * 6.2);
      }

      ctx.clearRect(0, 0, w, h);

      if (curMode === 'TITLE_MENU' || curMode === 'LOADING' || curMode === 'ROUND_SUMMARY') {
        drawAmbientStars(ctx, sprites, s.stars, w, h, dt, s.beatGlow * 0.5, cfg.neonIntensity);
        return;
      }

      ctx.save();
      if (s.shakePower > 0 && !reduced) {
        ctx.translate(
          (Math.random() - 0.5) * s.shakePower * 1.4,
          (Math.random() - 0.5) * s.shakePower * 1.4
        );
      }

      drawAmbientStars(ctx, sprites, s.stars, w, h, dt, s.beatGlow, cfg.neonIntensity);

      // 1. 3D PERSPECTIVE TRAPEZOID STAGE DECK (cached gradients — zero per-frame allocs!)
      draw3DHighwayDeck(ctx, layout, grads, s.lanePressed, s.laneFlash, s.beatGlow, fever, cfg);

      // 2. Scrolling 3D perspective beat grid bars (song BPM locked)
      const firstBeat = Math.floor((chartTimeMs - songFirstBeatMs) / songBeatMs);
      const lastBeat = Math.ceil((chartTimeMs + approachMs - songFirstBeatMs) / songBeatMs);
      for (let b = firstBeat; b <= lastBeat; b++) {
        const beatTime = songFirstBeatMs + b * songBeatMs;
        const u = 1 - (beatTime - chartTimeMs) / approachMs;
        if (u < 0 || u > 1.05) continue;
        const p = projectDepth(u);
        const y = layout.horizonY + (layout.hitY - layout.horizonY) * p;
        const hw = layout.topHalfW + (layout.hitHalfW - layout.topHalfW) * p;
        const isBar = ((b % 4) + 4) % 4 === 0;
        ctx.strokeStyle = isBar
          ? `rgba(224, 242, 254, ${(0.14 + 0.22 * p).toFixed(3)})`
          : `rgba(186, 230, 253, ${(0.04 + 0.08 * p).toFixed(3)})`;
        ctx.lineWidth = isBar ? 1.5 : 1;
        ctx.beginPath();
        ctx.moveTo(layout.cx - hw, y);
        ctx.lineTo(layout.cx + hw, y);
        ctx.stroke();
      }

      // Single windowed pass collects only visible holds and notes (O(visible), zero allocs!)
      let holdCount = 0;
      let noteCount = 0;
      const maxVisibleTime = chartTimeMs + approachMs * 1.04;
      for (let i = s.firstLiveIdx; i < notesLen; i++) {
        const n = notesArr[i];
        if (n.timeMs > maxVisibleTime) break;
        if (n.state === 'hit' || n.state === 'missed') continue;
        const isHolding = n.state === 'holding';
        const uStart = isHolding ? 1 : 1 - (n.timeMs - chartTimeMs) / approachMs;
        if (n.durationMs > 0) {
          const uEnd = 1 - (n.timeMs + n.durationMs - chartTimeMs) / approachMs;
          if (uStart >= -0.02 && uEnd <= 1.15 && holdCount < MAX_VISIBLE_NOTES) {
            VISIBLE_HOLD_IDXS[holdCount++] = i;
          }
        }
        if (uStart >= 0 && uStart <= 1.16 && noteCount < MAX_VISIBLE_NOTES) {
          VISIBLE_NOTE_IDXS[noteCount++] = i;
        }
      }

      // 3. Draw 3D Hold Note Ribbons back-to-front (horizon -> foreground)
      for (let k = holdCount - 1; k >= 0; k--) {
        const n = notesArr[VISIBLE_HOLD_IDXS[k]];
        const uStart = 1 - (n.timeMs - chartTimeMs) / approachMs;
        const uEnd = 1 - (n.timeMs + n.durationMs - chartTimeMs) / approachMs;
        draw3DHoldRibbon(ctx, layout, n, uStart, uEnd, chartTimeMs, approachMs, fever);
      }

      // 4. Judgment Bar & 3D Beveled Receptor Pads across the foreground
      draw3DReceptors(ctx, sprites, layout, s.lanePressed, s.laneFlash, s.beatGlow, fever, cfg);

      // 5. Draw 3D Beveled Tap/Hold Head Notes back-to-front (zero gradient allocs!)
      for (let k = noteCount - 1; k >= 0; k--) {
        const n = notesArr[VISIBLE_NOTE_IDXS[k]];
        const isHolding = n.state === 'holding';
        const u = isHolding ? 1 : 1 - (n.timeMs - chartTimeMs) / approachMs;
        const renderLane = isHolding ? getHoldLaneAtTime(n, chartTimeMs) : n.lane;
        const isCurved = !!n.bendPoints && n.bendPoints.length > 0;
        draw3DNoteTile(ctx, sprites, layout, renderLane, u, isHolding, isCurved, !!n.flick, cfg.neonIntensity);
      }

      // 6. Fast sprite-based shockwave rings & burst particles (swap-and-pop removal, ZERO splice shift!)
      for (let i = s.rings.length - 1; i >= 0; i--) {
        const r = s.rings[i];
        r.radius += (r.maxRadius - r.radius) * Math.min(1, dt * 15);
        r.alpha -= dt * 3.5;
        if (r.alpha <= 0.02) {
          const last = s.rings.pop()!;
          if (i < s.rings.length) s.rings[i] = last;
          continue;
        }
        if (r.isFlick) {
          ctx.strokeStyle = `rgba(253,224,71,${r.alpha.toFixed(2)})`;
        } else {
          const [cr, cg, cb] = LANE_RGB[r.colorIdx];
          ctx.strokeStyle = `rgba(${cr},${cg},${cb},${r.alpha.toFixed(2)})`;
        }
        ctx.lineWidth = Math.max(1, (r.isFlick ? 4 : 3) * r.alpha);
        ctx.beginPath();
        ctx.ellipse(r.x, r.y, r.radius, r.radius * 0.42, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      for (let i = s.particles.length - 1; i >= 0; i--) {
        const pt = s.particles[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vy += (pt.isFlick ? 280 : 420) * dt;
        pt.alpha -= pt.decay * dt;
        if (pt.alpha <= 0.02) {
          const last = s.particles.pop()!;
          if (i < s.particles.length) s.particles[i] = last;
          continue;
        }
        ctx.globalAlpha = pt.alpha;
        if (pt.isFlick) {
          ctx.drawImage(sprites.flickStar, pt.x - pt.size, pt.y - pt.size, pt.size * 2, pt.size * 2);
        } else if (pt.isHeart) {
          drawMiniHeart(ctx, pt.x, pt.y, pt.size * 0.55, LANE_COLORS[pt.colorIdx]);
        } else {
          const sp = sprites.stars[pt.colorIdx];
          ctx.drawImage(sp, pt.x - pt.size, pt.y - pt.size, pt.size * 2, pt.size * 2);
        }
      }
      ctx.globalAlpha = 1;

      // 7. Centered Iridescent Judgment + Big Bold Combo (cached gradients!)
      drawJudgmentAndCombo(ctx, layout, grads, s, ts, fever);

      ctx.restore();
    };

    rafId = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('resize', resize);
      window.removeEventListener('scroll', updateRectLeft);
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    };
  }, [audioEngine, stageMotionRef]);

  const interactive = mode === 'PLAYING' || mode === 'COUNTDOWN';

  return (
    <canvas
      ref={canvasRef}
      className={`fixed inset-0 h-full w-full touch-none select-none ${
        interactive ? 'cursor-pointer' : 'pointer-events-none'
      }`}
      aria-label="Arena 3D game rhythm 4 jalur D F J K"
    />
  );
}

function draw3DHighwayDeck(
  ctx: CanvasRenderingContext2D,
  layout: Layout3D,
  grads: CachedGradients,
  pressed: boolean[],
  flash: number[],
  beatGlow: number,
  fever: boolean,
  cfg: UserSettings
) {
  // Outer trapezoid translucent crystal surface (pre-cached gradient)
  ctx.fillStyle = grads.deckGrad;
  ctx.beginPath();
  ctx.moveTo(layout.cx - layout.topHalfW, layout.horizonY);
  ctx.lineTo(layout.cx + layout.topHalfW, layout.horizonY);
  ctx.lineTo(layout.cx + layout.bottomHalfW, layout.bottomY);
  ctx.lineTo(layout.cx - layout.bottomHalfW, layout.bottomY);
  ctx.closePath();
  ctx.fill();

  // Fever subtle iridescent wash inside trapezoid
  if (fever) {
    ctx.globalAlpha = Math.min(1, 0.72 + beatGlow * 0.35);
    ctx.fillStyle = grads.feverGrad;
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // Pressed lane light cone climbing toward vanishing point (pre-cached gradients + globalAlpha)
  for (let lane = 0; lane < 4; lane++) {
    const intensity = Math.max(pressed[lane] ? 0.28 : 0, flash[lane] * 0.34);
    if (intensity <= 0.01) continue;
    const qt = laneQuadAtDepth(layout, lane, 0);
    const qb = laneQuadAtDepth(layout, lane, 1);
    ctx.globalAlpha = intensity;
    ctx.fillStyle = grads.laneBeamGrads[lane];
    ctx.beginPath();
    ctx.moveTo(qt.x0, qt.y);
    ctx.lineTo(qt.x1, qt.y);
    ctx.lineTo(qb.x1, qb.y);
    ctx.lineTo(qb.x0, qb.y);
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Internal lane perspective dividers
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(224, 242, 254, 0.16)';
  for (let i = 1; i < 4; i++) {
    const tx = layout.cx - layout.topHalfW + ((layout.topHalfW * 2) * i) / 4;
    const bx = layout.cx - layout.bottomHalfW + ((layout.bottomHalfW * 2) * i) / 4;
    ctx.beginPath();
    ctx.moveTo(tx, layout.horizonY);
    ctx.lineTo(bx, layout.bottomY);
    ctx.stroke();
  }

  // Crisp glowing outer perspective rails (wide subtle halo line + razor white inner rail!)
  const railAlpha = Math.min(1, (0.55 + beatGlow * 0.35 + (fever ? 0.2 : 0)) * cfg.neonIntensity);
  ctx.lineCap = 'round';
  ctx.strokeStyle = fever
    ? `rgba(244, 114, 182, ${(railAlpha * 0.35).toFixed(3)})`
    : `rgba(56, 189, 248, ${(railAlpha * 0.38).toFixed(3)})`;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(layout.cx - layout.topHalfW, layout.horizonY);
  ctx.lineTo(layout.cx - layout.bottomHalfW, layout.bottomY);
  ctx.moveTo(layout.cx + layout.topHalfW, layout.horizonY);
  ctx.lineTo(layout.cx + layout.bottomHalfW, layout.bottomY);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(240, 249, 255, 0.88)';
  ctx.lineWidth = 1.8;
  ctx.stroke();
}

function draw3DHoldRibbon(
  ctx: CanvasRenderingContext2D,
  layout: Layout3D,
  n: ActiveNote,
  uStart: number,
  uEnd: number,
  chartTimeMs: number,
  approachMs: number,
  fever: boolean
) {
  const headU = n.state === 'holding' ? 1 : Math.min(1.06, uStart);
  const tailU = Math.max(0, uEnd);
  if (headU <= tailU) return;

  const isCurved = !!n.bendPoints && n.bendPoints.length > 0;
  const [r, g, b] = LANE_RGB[n.lane];
  const isActive = n.state === 'holding';

  const padFrac = isCurved ? 0.17 : 0.2;
  const steps = isCurved ? Math.max(12, Math.min(MAX_RIBBON_STEPS, Math.round((headU - tailU) * 28))) : 1;

  for (let i = 0; i <= steps; i++) {
    const frac = i / steps;
    const u = tailU + (headU - tailU) * frac;
    const p = projectDepth(u);
    const sliceTimeMs = chartTimeMs + (1 - u) * approachMs;
    const lane = isCurved ? getHoldLaneAtTime(n, sliceTimeMs) : n.lane;
    const q = laneQuadAtDepth(layout, lane, p);
    const cx = (q.x0 + q.x1) / 2;
    const hw = (q.x1 - q.x0) * (0.5 - padFrac);
    RIBBON_LEFT_X[i] = cx - hw;
    RIBBON_RIGHT_X[i] = cx + hw;
    RIBBON_MID_X[i] = cx;
    RIBBON_Y[i] = q.y;
    RIBBON_SCALE[i] = q.scale;
  }

  // Zero-allocation layered glowing ribbon fill
  ctx.fillStyle = isCurved
    ? isActive
      ? 'rgba(249, 168, 212, 0.84)'
      : 'rgba(244, 114, 182, 0.58)'
    : `rgba(${r},${g},${b},${isActive ? 0.84 : 0.56})`;
  ctx.beginPath();
  ctx.moveTo(RIBBON_LEFT_X[0], RIBBON_Y[0]);
  for (let i = 1; i <= steps; i++) ctx.lineTo(RIBBON_LEFT_X[i], RIBBON_Y[i]);
  for (let i = steps; i >= 0; i--) ctx.lineTo(RIBBON_RIGHT_X[i], RIBBON_Y[i]);
  ctx.closePath();
  ctx.fill();

  const headScale = RIBBON_SCALE[steps] || 1;
  // Crisp outer glowing edges
  ctx.strokeStyle = isCurved
    ? 'rgba(255, 255, 255, 0.94)'
    : fever
      ? 'rgba(255,255,255,0.92)'
      : 'rgba(224,242,254,0.82)';
  ctx.lineWidth = Math.max(1.2, (isCurved ? 2.6 : 2.2) * headScale);
  ctx.beginPath();
  ctx.moveTo(RIBBON_LEFT_X[0], RIBBON_Y[0]);
  for (let i = 1; i <= steps; i++) ctx.lineTo(RIBBON_LEFT_X[i], RIBBON_Y[i]);
  ctx.moveTo(RIBBON_RIGHT_X[0], RIBBON_Y[0]);
  for (let i = 1; i <= steps; i++) ctx.lineTo(RIBBON_RIGHT_X[i], RIBBON_Y[i]);
  ctx.stroke();

  // Inner luminous pearl core ribbon stroke (gives rich iridescent glow with zero gradient allocs)
  ctx.strokeStyle = isCurved ? 'rgba(255, 245, 250, 0.92)' : 'rgba(240, 249, 255, 0.82)';
  ctx.lineWidth = Math.max(1.5, (isCurved ? 4.4 : 3.6) * headScale);
  ctx.beginPath();
  ctx.moveTo(RIBBON_MID_X[0], RIBBON_Y[0]);
  for (let i = 1; i <= steps; i++) ctx.lineTo(RIBBON_MID_X[i], RIBBON_Y[i]);
  ctx.stroke();

  // Glowing tail cap + bend waypoint diamond nodes so turns are instantly readable!
  if (isCurved && n.bendPoints) {
    ctx.fillStyle = '#ffffff';
    for (let w = 0; w < n.bendPoints.length; w++) {
      const wpTime = n.timeMs + n.bendPoints[w].offsetMs;
      const wpU = 1 - (wpTime - chartTimeMs) / approachMs;
      if (wpU < tailU - 0.01 || wpU > headU + 0.01) continue;
      const wpP = projectDepth(Math.max(0, Math.min(1.06, wpU)));
      const q = laneQuadAtDepth(layout, n.bendPoints[w].lane, wpP);
      const wx = (q.x0 + q.x1) / 2;
      const sz = Math.max(3, 8.5 * q.scale);
      ctx.beginPath();
      ctx.moveTo(wx, q.y - sz * 0.75);
      ctx.lineTo(wx + sz, q.y);
      ctx.lineTo(wx, q.y + sz * 0.75);
      ctx.lineTo(wx - sz, q.y);
      ctx.closePath();
      ctx.fill();
    }
  }
}

function draw3DReceptors(
  ctx: CanvasRenderingContext2D,
  sprites: GlowSprites,
  layout: Layout3D,
  pressed: boolean[],
  flash: number[],
  beatGlow: number,
  fever: boolean,
  cfg: UserSettings
) {
  // Foreground judgment deck bar (matching the Rhythm Hive clean horizon bar)
  const hitLeft = layout.cx - layout.hitHalfW;
  const hitRight = layout.cx + layout.hitHalfW;

  // Translucent strip behind receptor pads
  const qFront = laneQuadAtDepth(layout, 0, 1.07);
  const qBack = laneQuadAtDepth(layout, 0, 0.94);
  const fHalf = qFront.halfW;
  const bHalf = qBack.halfW;
  ctx.fillStyle = 'rgba(8, 22, 50, 0.45)';
  ctx.beginPath();
  ctx.moveTo(layout.cx - bHalf, qBack.y);
  ctx.lineTo(layout.cx + bHalf, qBack.y);
  ctx.lineTo(layout.cx + fHalf, qFront.y);
  ctx.lineTo(layout.cx - fHalf, qFront.y);
  ctx.closePath();
  ctx.fill();

  // Crisp glowing judgment hairline (aqua/emerald-white accent)
  ctx.fillStyle = fever ? 'rgba(244, 114, 182, 0.9)' : 'rgba(52, 211, 153, 0.85)';
  ctx.fillRect(hitLeft, layout.hitY - 1, hitRight - hitLeft, 2.5 + beatGlow * 0.8);

  // Foreground outer white horizontal accent edge
  ctx.strokeStyle = 'rgba(224, 242, 254, 0.65)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(layout.cx - fHalf, qFront.y);
  ctx.lineTo(layout.cx + fHalf, qFront.y);
  ctx.stroke();

  // Four 3D beveled receptor pads
  for (let lane = 0; lane < 4; lane++) {
    const isDown = pressed[lane];
    const fl = flash[lane];
    const push = isDown ? 4 : 0;
    const pBack = 0.96 + (isDown ? 0.01 : 0);
    const pFront = 1.045 + (isDown ? 0.01 : 0);

    const qb = laneQuadAtDepth(layout, lane, pBack);
    const qf = laneQuadAtDepth(layout, lane, pFront);
    const padX = (qf.x1 - qf.x0) * 0.09;
    const [r, g, b] = LANE_RGB[lane];

    // Pre-baked glow halo under active pad (ZERO shadowBlur!)
    if (isDown || fl > 0.08) {
      const cx = (qf.x0 + qf.x1) / 2;
      const halo = sprites.halos[lane];
      const hw = (qf.x1 - qf.x0) * 1.35;
      const hh = 56 * cfg.neonIntensity;
      ctx.globalAlpha = Math.min(1, (isDown ? 0.85 : fl * 0.9) * cfg.neonIntensity);
      ctx.drawImage(halo, cx - hw / 2, layout.hitY - hh / 2 + push, hw, hh);
      ctx.globalAlpha = 1;
    }

    // Pad 3D bevel face
    ctx.fillStyle = isDown ? `rgba(${r},${g},${b},0.65)` : `rgba(${r},${g},${b},0.16)`;
    ctx.strokeStyle = isDown ? '#ffffff' : `rgba(${r},${g},${b},0.78)`;
    ctx.lineWidth = isDown ? 2.4 : 1.6;
    ctx.beginPath();
    ctx.moveTo(qb.x0 + padX * 0.85, qb.y + push);
    ctx.lineTo(qb.x1 - padX * 0.85, qb.y + push);
    ctx.lineTo(qf.x1 - padX, qf.y + push);
    ctx.lineTo(qf.x0 + padX, qf.y + push);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Key hint nicely seated in the foreground skirt below the pad
    if (cfg.showKeyHints) {
      const kx = (qf.x0 + qf.x1) / 2;
      const ky = qFront.y + Math.max(24, (layout.bottomY - qFront.y) * 0.34);
      ctx.font = '700 15px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = isDown ? '#ffffff' : 'rgba(224, 242, 254, 0.8)';
      ctx.fillText(LANE_LABELS[lane], kx, ky);
    }
  }
}

/**
 * Draws a chunky, glossy 3D perspective note tile inspired by Rhythm Hive's
 * elevated cream/yellow blocks, re-themed in dreamy Hearts2Hearts blue-white!
 */
function draw3DNoteTile(
  ctx: CanvasRenderingContext2D,
  sprites: GlowSprites,
  layout: Layout3D,
  lane: number,
  u: number,
  isHolding: boolean,
  isCurved: boolean,
  isFlick: boolean,
  neonIntensity: number
) {
  const depthHalf = 0.036;
  const pBack = projectDepth(Math.max(0, u - depthHalf));
  const pFront = projectDepth(Math.min(1.18, u + depthHalf * 0.72));
  const qb = laneQuadAtDepth(layout, lane, pBack);
  const qf = laneQuadAtDepth(layout, lane, pFront);
  const padB = (qb.x1 - qb.x0) * 0.08;
  const padF = (qf.x1 - qf.x0) * 0.08;

  const thickness = Math.max(3, 14 * qf.scale);
  const colorIdx = Math.max(0, Math.min(3, Math.round(lane)));
  const centerX = (qf.x0 + qf.x1) / 2;
  const centerY = (qb.y + qf.y) / 2;

  // Soft pre-baked glow sprite underneath the 3D note tile (zero shadowBlur!)
  const halo = isFlick ? sprites.flickHalo : sprites.halos[colorIdx];
  const hw = (qf.x1 - qf.x0) * (isFlick ? 1.48 : isCurved && isHolding ? 1.48 : 1.25);
  const hh = thickness * (isFlick ? 4.2 : isCurved && isHolding ? 4.2 : 3.4);
  ctx.globalAlpha = Math.min(0.95, (isFlick ? 0.78 : isHolding ? 0.9 : 0.44) * neonIntensity);
  ctx.drawImage(halo, centerX - hw / 2, centerY - hh / 2, hw, hh);
  ctx.globalAlpha = 1;

  const topOffset = thickness * 0.2;
  // 3D front thickness side wall
  ctx.fillStyle = isFlick ? '#d97706' : isCurved ? '#be185d' : LANE_DARK_EDGE[colorIdx];
  ctx.beginPath();
  ctx.moveTo(qf.x0 + padF, qf.y - topOffset);
  ctx.lineTo(qf.x1 - padF, qf.y - topOffset);
  ctx.lineTo(qf.x1 - padF, qf.y + thickness * 0.78);
  ctx.lineTo(qf.x0 + padF, qf.y + thickness * 0.78);
  ctx.closePath();
  ctx.fill();

  // Top glossy beveled face (zero per-note gradient allocation!)
  ctx.fillStyle = isFlick ? '#fef08a' : isCurved ? '#f9a8d4' : LANE_BODY_RGB[colorIdx];
  ctx.beginPath();
  ctx.moveTo(qb.x0 + padB, qb.y - topOffset);
  ctx.lineTo(qb.x1 - padB, qb.y - topOffset);
  ctx.lineTo(qf.x1 - padF, qf.y - topOffset);
  ctx.lineTo(qf.x0 + padF, qf.y - topOffset);
  ctx.closePath();
  ctx.fill();

  // Specular top white highlight strip for crisp glossy 3D sheen
  const midLeftX = (qb.x0 + padB + qf.x0 + padF) * 0.5;
  const midRightX = (qb.x1 - padB + qf.x1 - padF) * 0.5;
  const midY = (qb.y + qf.y) * 0.5 - topOffset;
  ctx.fillStyle = isFlick ? 'rgba(255, 255, 255, 0.65)' : 'rgba(255, 255, 255, 0.48)';
  ctx.beginPath();
  ctx.moveTo(qb.x0 + padB, qb.y - topOffset);
  ctx.lineTo(qb.x1 - padB, qb.y - topOffset);
  ctx.lineTo(midRightX, midY);
  ctx.lineTo(midLeftX, midY);
  ctx.closePath();
  ctx.fill();

  // Crisp bright bevel border
  ctx.strokeStyle = isFlick ? '#fffbeb' : 'rgba(255, 255, 255, 0.94)';
  ctx.lineWidth = Math.max(1, (isFlick ? 2.2 : 1.8) * qf.scale);
  ctx.beginPath();
  ctx.moveTo(qb.x0 + padB, qb.y - topOffset);
  ctx.lineTo(qb.x1 - padB, qb.y - topOffset);
  ctx.lineTo(qf.x1 - padF, qf.y - topOffset);
  ctx.lineTo(qf.x0 + padF, qf.y - topOffset);
  ctx.closePath();
  ctx.stroke();

  if (isFlick) {
    // Signature Rhythm Hive–style 3D upward flick arrow perched cleanly above the tile!
    const tileW = qf.x1 - qf.x0 - padF * 2;
    const arrowW = Math.max(8, tileW * 0.34);
    const arrowH = Math.max(7, 16 * qf.scale);
    const baseY = qb.y - topOffset - Math.max(2, 4 * qf.scale);
    const stemW = arrowW * 0.48;
    const headY = baseY - arrowH * 0.45;
    const tipY = baseY - arrowH * 1.15;

    ctx.fillStyle = '#fffbeb';
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = Math.max(1.2, 2.2 * qf.scale);
    ctx.beginPath();
    ctx.moveTo(centerX - stemW, baseY);
    ctx.lineTo(centerX + stemW, baseY);
    ctx.lineTo(centerX + stemW, headY);
    ctx.lineTo(centerX + arrowW, headY);
    ctx.lineTo(centerX, tipY);
    ctx.lineTo(centerX - arrowW, headY);
    ctx.lineTo(centerX - stemW, headY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (qf.scale > 0.42) {
    // Cute luminous heart emblem on closer regular/hold notes
    drawMiniHeart(ctx, centerX, centerY - thickness * 0.16, (isCurved ? 6.2 : 5.2) * qf.scale, 'rgba(255,255,255,0.95)');
  }
}

function drawAmbientStars(
  ctx: CanvasRenderingContext2D,
  sprites: GlowSprites,
  stars: AmbientStar[],
  w: number,
  h: number,
  dt: number,
  beatGlow: number,
  neonIntensity: number
) {
  for (let i = 0; i < stars.length; i++) {
    const st = stars[i];
    st.y -= st.speed * dt * (1 + beatGlow * 1.2);
    if (st.y < -0.05) {
      st.y = 1.05;
      st.x = Math.random();
    }
    const alpha = Math.min(0.8, st.alpha * (0.65 + beatGlow * 0.55) * neonIntensity);
    const sz = st.size * (1 + beatGlow * 0.3);
    ctx.globalAlpha = alpha;
    ctx.drawImage(sprites.stars[i % 4], st.x * w - sz, st.y * h - sz, sz * 2, sz * 2);
  }
  ctx.globalAlpha = 1;
}

function drawJudgmentAndCombo(
  ctx: CanvasRenderingContext2D,
  layout: Layout3D,
  grads: CachedGradients,
  s: {
    combo: number;
    comboPop: number;
    lastJudgment: JudgmentType | null;
    lastJudgmentAt: number;
    lastDeltaMs: number;
  },
  ts: number,
  fever: boolean
) {
  const cx = layout.cx;
  const centerY = layout.hitY - Math.max(118, (layout.hitY - layout.horizonY) * 0.24);

  // Subtle, crisp iridescent Judgment Banner (pre-cached gradients!)
  const age = ts - s.lastJudgmentAt;
  if (s.lastJudgment && age < 480) {
    const t = age / 480;
    const alpha = 1 - Math.pow(t, 2.0);
    const pop = age < 80 ? 1 + (1 - age / 80) * 0.18 : 1;

    ctx.save();
    ctx.translate(cx, centerY - 20);
    ctx.scale(pop, pop);
    ctx.globalAlpha = alpha;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '800 20px "Outfit", sans-serif';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(4, 13, 30, 0.72)';
    const label = JUDGMENT_LABELS[s.lastJudgment];
    ctx.strokeText(label, 0, 0);
    ctx.fillStyle = grads.judgmentGrads[s.lastJudgment];
    ctx.fillText(label, 0, 0);
    ctx.restore();
  }

  // Balanced bold Combo number right underneath
  if (s.combo >= 2) {
    const scale = 1 + s.comboPop * 0.16;
    ctx.save();
    ctx.translate(cx, centerY + 14);
    ctx.scale(scale, scale);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '800 38px "JetBrains Mono", monospace';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(4, 13, 30, 0.78)';
    ctx.strokeText(String(s.combo), 0, 0);
    ctx.fillStyle = fever ? '#f0f9ff' : '#ffffff';
    ctx.fillText(String(s.combo), 0, 0);
    ctx.restore();
  }
}

function drawMiniHeart(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  color: string
) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y + size * 0.7);
  ctx.bezierCurveTo(x - size * 1.15, y - size * 0.1, x - size * 0.8, y - size * 1.15, x, y - size * 0.35);
  ctx.bezierCurveTo(x + size * 0.8, y - size * 1.15, x + size * 1.15, y - size * 0.1, x, y + size * 0.7);
  ctx.closePath();
  ctx.fill();
}
