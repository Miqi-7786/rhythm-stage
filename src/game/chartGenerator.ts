import { sampleBeatMap, SONG_BEAT_MAPS, type SongBeatMap } from './beatMaps';
import { getBeatMs, songBarToMs } from './songData';
import {
  type Difficulty,
  getHoldEndLane,
  getHoldLaneAtTime,
  type HoldWaypoint,
  type JudgmentWindows,
  type Note,
  type SongTrack,
} from './types';

/** Sharper arcade-tuned timing windows so accuracy & skill really shine across all 3 levels. */
export const JUDGMENT_WINDOWS: Record<Difficulty, JudgmentWindows> = {
  easy: { perfect: 66, great: 120, good: 170, miss: 215 },
  normal: { perfect: 50, great: 98, good: 145, miss: 185 },
  hard: { perfect: 38, great: 80, good: 120, miss: 158 },
};

export const DIFFICULTY_META: Record<
  Difficulty,
  {
    label: string;
    stars: number;
    tagline: string;
    recommendedSpeed: number;
  }
> = {
  easy: {
    label: 'Easy',
    stars: 4,
    tagline: 'Beat aktif 4-ketuk, aksen off-beat, chord ringan & hold belok halus',
    recommendedSpeed: 2.6,
  },
  normal: {
    label: 'Normal',
    stars: 7,
    tagline: 'Alur 8th-note rapat, chord ganda, aksen 16th & hold belok dinamis',
    recommendedSpeed: 3.3,
  },
  hard: {
    label: 'Hard',
    stars: 10,
    tagline: 'Arcade ekstrem! Stream 16th-note, jump chord cepat & zig-zag hold',
    recommendedSpeed: 4.0,
  },
};

type Lane = 0 | 1 | 2 | 3;

interface BendSpec {
  /** Fraction of total hold duration (0 < frac <= 1). */
  frac: number;
  lane: Lane;
}

interface PatternBuilder {
  add: (
    bar: number,
    beatOffset: number,
    lane: Lane,
    sectionId: string,
    durationBeats?: number,
    bendPath?: Lane[]
  ) => void;
  chord: (bar: number, beatOffset: number, lanes: Lane[], sectionId: string) => void;
  dualHold: (
    bar: number,
    beatOffset: number,
    leftLane: Lane,
    rightLane: Lane,
    sectionId: string,
    durationBeats: number,
    leftPath?: Lane[],
    rightPath?: Lane[]
  ) => void;
  sampleOnset: (bar: number, beatOffset: number) => number;
  sampleKick: (bar: number, beatOffset: number) => number;
  sampleEnergy: (bar: number, beatOffset: number) => number;
  getNotes: () => Note[];
}

function buildBendPoints(durationMs: number, startLane: Lane, path?: Lane[]): HoldWaypoint[] | undefined {
  if (!path || path.length === 0 || durationMs < 240) return undefined;

  const cleaned: Lane[] = [];
  let prev: Lane = startLane;
  for (const lane of path) {
    if (lane !== prev) {
      cleaned.push(lane);
      prev = lane;
    }
  }
  if (cleaned.length === 0) return undefined;

  const specs: BendSpec[] = cleaned.map((lane, idx) => {
    const frac = (idx + 1) / cleaned.length;
    return { frac: idx === cleaned.length - 1 ? Math.min(0.93, frac) : frac * 0.93, lane };
  });

  const points: HoldWaypoint[] = [];
  let lastOffset = 0;
  for (let i = 0; i < specs.length; i++) {
    const rawOff = Math.round(durationMs * specs[i].frac);
    const offsetMs = Math.max(lastOffset + 80, Math.min(durationMs, rawOff));
    if (offsetMs > durationMs) break;
    points.push({ offsetMs, lane: specs[i].lane });
    lastOffset = offsetMs;
  }
  return points.length > 0 ? points : undefined;
}

/** Checks if two notes' continuous lane paths collide anywhere during their overlap. Curved holds may sit adjacent. */
function pathsCollide(a: Note, b: Note): boolean {
  const aStart = a.timeMs;
  const aEnd = a.timeMs + a.durationMs;
  const bStart = b.timeMs;
  const bEnd = b.timeMs + b.durationMs;
  const ovStart = Math.max(aStart, bStart);
  const ovEnd = Math.min(aEnd, bEnd);
  if (ovEnd < ovStart - 35) return false;

  const samples = ovEnd - ovStart < 35 ? 1 : 6;
  for (let s = 0; s <= samples; s++) {
    const t = ovEnd <= ovStart ? ovStart : ovStart + ((ovEnd - ovStart) * s) / samples;
    const la = getHoldLaneAtTime(a, t);
    const lb = getHoldLaneAtTime(b, t);
    if (Math.abs(la - lb) < 0.88) return true;
  }
  return false;
}

function createBuilder(song: SongTrack): PatternBuilder {
  const list: Note[] = [];
  let nextId = 1;
  const occupied = new Set<string>();
  const beatMs = getBeatMs(song);
  const maxTimeMs = song.durationMs - 1350;
  const beatMap: SongBeatMap | undefined = SONG_BEAT_MAPS[song.id];

  const pushNote = (
    bar: number,
    beatOffset: number,
    lane: Lane,
    sectionId: string,
    durationBeats = 0,
    bendPath?: Lane[],
    flick = false
  ) => {
    const timeMs = Math.round(songBarToMs(song, bar, beatOffset));
    if (timeMs < 130 || timeMs > maxTimeMs) return;
    const key = `${lane}:${Math.round(timeMs / 18)}`;
    if (occupied.has(key)) return;
    occupied.add(key);

    const rawDuration = durationBeats > 0 ? Math.round(durationBeats * beatMs) : 0;
    const durationMs =
      rawDuration > 0 ? Math.max(0, Math.min(rawDuration, maxTimeMs - timeMs)) : 0;
    const finalDur = !flick && durationMs >= 180 ? durationMs : 0;
    const bendPoints = finalDur > 0 ? buildBendPoints(finalDur, lane, bendPath) : undefined;

    list.push({
      id: nextId++,
      lane,
      timeMs,
      durationMs: finalDur,
      sectionId,
      ...(bendPoints ? { bendPoints } : {}),
      ...(flick ? { flick: true } : {}),
    });
  };

  return {
    add: (bar, beatOffset, lane, sectionId, durationBeats = 0, bendPath) =>
      pushNote(bar, beatOffset, lane, sectionId, durationBeats, bendPath, false),
    chord: (bar, beatOffset, lanes, sectionId) => {
      const unique = lanes.slice(0, 2);
      // Adjacent simultaneous tap chord (D+F, F+J, J+K) -> single upward-swipe FLICK note!
      if (unique.length === 2 && Math.abs(unique[0] - unique[1]) === 1) {
        const pickIdx = Math.abs(bar * 7 + Math.round(beatOffset * 4)) % 2;
        pushNote(bar, beatOffset, unique[pickIdx], sectionId, 0, undefined, true);
        return;
      }
      // Spaced chord (D+J, D+K, F+K) -> keep as 2 simultaneous tap notes
      for (const lane of unique) {
        pushNote(bar, beatOffset, lane, sectionId, 0, undefined, false);
      }
    },
    dualHold: (bar, beatOffset, leftLane, rightLane, sectionId, durationBeats, leftPath, rightPath) => {
      const l = Math.min(leftLane, rightLane) as Lane;
      const r = Math.max(leftLane, rightLane) as Lane;
      if (l === r) {
        pushNote(bar, beatOffset, l, sectionId, durationBeats, leftPath, false);
        return;
      }
      // Curved/straight dual holds are allowed to sit adjacent
      pushNote(bar, beatOffset, l, sectionId, durationBeats, leftPath, false);
      pushNote(bar, beatOffset, r, sectionId, durationBeats, rightPath, false);
    },
    sampleOnset: (bar, beatOffset) => sampleBeatMap(beatMap, bar, beatOffset, 'onset'),
    sampleKick: (bar, beatOffset) => sampleBeatMap(beatMap, bar, beatOffset, 'kick'),
    sampleEnergy: (bar, beatOffset) => sampleBeatMap(beatMap, bar, beatOffset, 'energy'),
    getNotes: () => {
      const sorted = list.sort((a, b) => a.timeMs - b.timeMs || a.lane - b.lane);
      const accepted: Note[] = [];

      for (const note of sorted) {
        const noteEnd = note.timeMs + note.durationMs;
        let activeCount = 0;
        let rejected = false;

        for (let j = accepted.length - 1; j >= 0; j--) {
          const prev = accepted[j];
          const prevEnd = prev.timeMs + prev.durationMs;
          if (prev.timeMs < note.timeMs - 6500 && prevEnd < note.timeMs - 100) break;

          // Brief release gap on the lane where the previous note ended (prevents impossible overlap jacks)
          const prevEndLane = getHoldEndLane(prev);
          if (prevEndLane === note.lane && note.timeMs < prevEnd + 65) {
            rejected = true;
            break;
          }

          // Reject notes whose start or curving body collides directly on the same lane
          if (pathsCollide(prev, note)) {
            rejected = true;
            break;
          }

          // Adjacent simultaneous TAP + TAP (both durationMs === 0) -> collapse into one FLICK note!
          if (
            prev.durationMs === 0 &&
            note.durationMs === 0 &&
            Math.abs(prev.timeMs - note.timeMs) <= 42 &&
            Math.abs(prev.lane - note.lane) === 1
          ) {
            prev.flick = true;
            rejected = true;
            break;
          }

          // Strict invariant: NEVER allow 3+ simultaneous active notes (chords + holds <= 2)
          const overlapsStart = Math.abs(prev.timeMs - note.timeMs) <= 42;
          const overlapsHoldStart =
            prev.durationMs > 0 && note.timeMs >= prev.timeMs - 42 && note.timeMs <= prevEnd + 42;
          const overlapsHoldBody =
            note.durationMs > 0 && prev.timeMs >= note.timeMs - 42 && prev.timeMs <= noteEnd + 42;
          if (overlapsStart || overlapsHoldStart || overlapsHoldBody) {
            activeCount++;
            if (activeCount >= 2) {
              rejected = true;
              break;
            }
          }
        }

        if (!rejected) {
          accepted.push(note);
        }
      }
      return accepted;
    },
  };
}

/** Deterministic energetic lane motifs avoiding repetitive jacks */
const MOTIFS: Lane[][] = [
  [0, 1, 2, 3],
  [3, 2, 1, 0],
  [0, 2, 1, 3],
  [3, 1, 2, 0],
  [1, 3, 0, 2],
  [2, 0, 3, 1],
  [0, 1, 3, 2],
  [3, 2, 0, 1],
  [1, 2, 3, 0],
  [2, 1, 0, 3],
];

// Adjacent pairs (0+1, 1+2, 2+3) automatically convert into FLICK (petik geser ke atas) notes!
// Spaced pairs (0+3, 0+2, 1+3) stay as 2-key simultaneous chords.
const CHORD_PAIRS: [Lane, Lane][] = [
  [0, 3],
  [1, 2],
  [0, 2],
  [1, 3],
  [0, 1],
  [2, 3],
];

/** Curated expressive curve paths per difficulty (relative to start lane). */
function chooseCurvePath(
  startLane: Lane,
  difficulty: Difficulty,
  seed: number,
  durationBeats: number
): Lane[] {
  if (difficulty === 'easy') {
    if (durationBeats >= 1.5) {
      const patterns: Record<Lane, Lane[][]> = {
        0: [[1, 2], [1]],
        1: [[2, 1], [0, 1]],
        2: [[1, 2], [3, 2]],
        3: [[2, 1], [2]],
      };
      return patterns[startLane][seed % patterns[startLane].length];
    }
    if (startLane === 0) return [1];
    if (startLane === 1) return [seed % 2 === 0 ? 2 : 0];
    if (startLane === 2) return [seed % 2 === 0 ? 1 : 3];
    return [2];
  }

  if (difficulty === 'normal') {
    const longEnough = durationBeats >= 1.25;
    if (longEnough) {
      const patterns: Record<Lane, Lane[][]> = {
        0: [[1, 2], [2, 1], [1, 3]],
        1: [[2, 3], [0, 2], [2, 1]],
        2: [[1, 0], [3, 1], [1, 2]],
        3: [[2, 1], [1, 2], [2, 0]],
      };
      return patterns[startLane][seed % patterns[startLane].length];
    }
    if (startLane === 0) return [seed % 2 === 0 ? 1 : 2];
    if (startLane === 1) return [seed % 2 === 0 ? 2 : 0];
    if (startLane === 2) return [seed % 2 === 0 ? 1 : 3];
    return [seed % 2 === 0 ? 2 : 1];
  }

  // Hard: aggressive S-curves & rapid zig-zag slides!
  const veryLong = durationBeats >= 1.5;
  const patternsLong: Record<Lane, Lane[][]> = {
    0: [[2, 1, 3], [1, 3, 2], [2, 0, 3], [1, 2, 0]],
    1: [[3, 0, 2], [2, 0, 3], [0, 2, 1], [3, 1, 2]],
    2: [[0, 3, 1], [1, 3, 0], [3, 1, 2], [0, 2, 1]],
    3: [[1, 2, 0], [2, 0, 1], [1, 3, 0], [2, 1, 3]],
  };
  const patternsMid: Record<Lane, Lane[][]> = {
    0: [[2, 1], [3, 1], [2, 0]],
    1: [[3, 2], [0, 2], [3, 0]],
    2: [[0, 1], [3, 1], [0, 3]],
    3: [[1, 2], [0, 2], [1, 3]],
  };
  const pool = veryLong ? patternsLong[startLane] : patternsMid[startLane];
  return pool[seed % pool.length];
}

/** Keeps dual simultaneous curves non-overlapping on left (0..1) and right (2..3) halves (adjacent holds allowed). */
function getDualCurvePaths(style: number): { left: Lane; right: Lane; leftPath?: Lane[]; rightPath?: Lane[] } {
  const variants: { left: Lane; right: Lane; leftPath?: Lane[]; rightPath?: Lane[] }[] = [
    { left: 0, right: 3, leftPath: [1], rightPath: [2] },
    { left: 1, right: 2, leftPath: [0], rightPath: [3] },
    { left: 0, right: 3, leftPath: [1, 0], rightPath: [2, 3] },
    { left: 1, right: 2, leftPath: [0, 1], rightPath: [3, 2] },
    { left: 0, right: 2, leftPath: [1, 0], rightPath: [3, 2] },
    { left: 1, right: 3, leftPath: [0, 1], rightPath: [2, 3] },
  ];
  return variants[style % variants.length];
}

/** Picks a non-colliding counter-lane for quick 16th-note runs. */
function stepLane(lane: Lane, delta: 1 | 2 | 3): Lane {
  return ((lane + delta) % 4) as Lane;
}

function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/**
 * Generates an energetic, onset-verified, BPM-locked chart for any Hearts2Hearts track.
 * Difficulty is significantly upgraded across ALL 3 levels (Easy / Normal / Hard) while
 * keeping rich curved holds, balanced sustain feel, and strictly <= 2 simultaneous notes.
 */
export function buildChart(song: SongTrack, difficulty: Difficulty): Note[] {
  if (song.id === 'iconic-heart') {
    return buildIconicHeartChart(song, difficulty);
  }
  return buildSectionChart(song, difficulty);
}

/** Waveform-guided high-engagement chart generator across all 16 non-flagship songs. */
function buildSectionChart(song: SongTrack, difficulty: Difficulty): Note[] {
  const b = createBuilder(song);
  const seed = hashSeed(song.id);
  const motifShift = seed % MOTIFS.length;
  const isSlowGroove = song.bpm < 102;
  const isFastTrack = song.bpm >= 126;

  for (const sec of song.sections) {
    const isIntro = sec.id === 'intro';
    const isOutro = sec.id === 'outro';
    const isChorus = sec.id.startsWith('chorus') || sec.id === 'final';
    const isFinale = sec.id === 'final';
    const isBridge = sec.id === 'bridge';
    const isDrop = sec.id === 'drop';
    const isPre = sec.id.startsWith('pre') || sec.id.startsWith('build');

    for (let bar = sec.startBar; bar < sec.endBar; bar++) {
      const idx = bar - sec.startBar;
      const m = MOTIFS[(idx + motifShift + sec.startBar) % MOTIFS.length];
      const pair = CHORD_PAIRS[(idx + seed) % CHORD_PAIRS.length];
      const pair2 = CHORD_PAIRS[(idx + seed + 1) % CHORD_PAIRS.length];
      const isLastBar = bar === sec.endBar - 1;
      const barSeed = seed + bar * 17 + idx * 7;

      const e0 = b.sampleEnergy(bar, 0);
      const e2 = b.sampleEnergy(bar, 2);
      const o0 = b.sampleOnset(bar, 0);
      const o05 = b.sampleOnset(bar, 0.5);
      const o1 = b.sampleOnset(bar, 1);
      const o15 = b.sampleOnset(bar, 1.5);
      const o2 = b.sampleOnset(bar, 2);
      const o25 = b.sampleOnset(bar, 2.5);
      const o3 = b.sampleOnset(bar, 3);
      const o35 = b.sampleOnset(bar, 3.5);
      const k0 = b.sampleKick(bar, 0);
      const k2 = b.sampleKick(bar, 2);

      // Skip truly silent intro/outro tails
      if ((isIntro || isOutro) && e0 < 0.06 && e2 < 0.06 && o0 < 0.12) continue;

      // ---------- INTRO ----------
      if (isIntro) {
        if (idx === 0 && bar === 0 && e0 < 0.16 && o0 < 0.25) continue;
        if (difficulty === 'easy') {
          b.add(bar, 0, m[0], sec.id, idx % 2 === 1 ? 1.25 : 0, idx % 2 === 1 ? chooseCurvePath(m[0], difficulty, barSeed, 1.25) : undefined);
          if (e0 >= 0.28 || o1 >= 0.28) b.add(bar, 1, m[1], sec.id);
          b.add(bar, 2, m[2], sec.id, e2 >= 0.4 ? 1.0 : 0);
          if (o3 >= 0.25 || e2 >= 0.35) b.add(bar, 3, m[3], sec.id);
        } else if (difficulty === 'normal') {
          if (idx % 2 === 0) {
            b.add(bar, 0, m[0], sec.id, 1.25, chooseCurvePath(m[0], difficulty, barSeed, 1.25));
            b.add(bar, 1.5, m[1], sec.id);
            b.add(bar, 2, m[2], sec.id, 1.25, chooseCurvePath(m[2], difficulty, barSeed + 3, 1.25));
            if (o35 >= 0.22) b.add(bar, 3.5, m[3], sec.id);
          } else {
            b.add(bar, 0, m[0], sec.id);
            if (o05 >= 0.2 || sec.energy > 0.42) b.add(bar, 0.5, m[1], sec.id);
            b.add(bar, 1, m[2], sec.id);
            b.add(bar, 2, m[3], sec.id);
            if (o25 >= 0.2) b.add(bar, 2.5, m[1], sec.id);
            b.add(bar, 3, m[0], sec.id);
            if (o35 >= 0.22) b.add(bar, 3.5, m[2], sec.id);
          }
        } else {
          if (idx % 2 === 0) {
            const d = getDualCurvePaths(barSeed);
            b.dualHold(bar, 0, d.left, d.right, sec.id, 1.5, d.leftPath, d.rightPath);
            b.add(bar, 2, m[2], sec.id);
            b.add(bar, 2.5, m[1], sec.id);
            b.add(bar, 3, m[3], sec.id);
            b.add(bar, 3.5, m[0], sec.id);
          } else {
            if (k0 >= 0.35 || o0 >= 0.45) b.chord(bar, 0, pair, sec.id);
            else b.add(bar, 0, m[0], sec.id);
            b.add(bar, 0.5, m[1], sec.id);
            b.add(bar, 1, m[2], sec.id);
            b.add(bar, 1.5, m[3], sec.id);
            b.add(bar, 2, m[1], sec.id, 1.25, chooseCurvePath(m[1], difficulty, barSeed + 5, 1.25));
            b.add(bar, 3.5, m[0], sec.id);
            if (o35 >= 0.35 || isSlowGroove) b.add(bar, 3.75, m[2], sec.id);
          }
        }
        continue;
      }

      // ---------- OUTRO ----------
      if (isOutro) {
        if (isLastBar) {
          if (difficulty === 'easy') {
            b.add(bar, 0, 1, sec.id, 2.0, [2]);
          } else {
            const d = getDualCurvePaths(barSeed);
            b.dualHold(bar, 0, d.left, d.right, sec.id, 2.25, d.leftPath, d.rightPath);
          }
        } else if (difficulty === 'easy') {
          b.add(bar, 0, m[0], sec.id, 1.25, chooseCurvePath(m[0], difficulty, barSeed, 1.25));
          b.add(bar, 2, m[2], sec.id, 1.0);
          if (o3 >= 0.25) b.add(bar, 3, m[3], sec.id);
        } else if (difficulty === 'normal') {
          b.add(bar, 0, m[0], sec.id, 1.25, chooseCurvePath(m[0], difficulty, barSeed, 1.25));
          b.add(bar, 1.5, m[1], sec.id);
          b.add(bar, 2, m[2], sec.id, 1.25, chooseCurvePath(m[2], difficulty, barSeed + 2, 1.25));
          b.add(bar, 3.5, m[3], sec.id);
        } else {
          if (k0 >= 0.35) b.chord(bar, 0, pair, sec.id);
          else b.add(bar, 0, m[0], sec.id);
          b.add(bar, 0.5, m[1], sec.id);
          b.add(bar, 1, m[2], sec.id);
          b.add(bar, 1.5, m[3], sec.id);
          b.add(bar, 2, m[0], sec.id, 1.5, chooseCurvePath(m[0], difficulty, barSeed + 1, 1.5));
        }
        continue;
      }

      // ---------- BRIDGE ----------
      if (isBridge) {
        if (difficulty === 'easy') {
          if (idx % 2 === 0) {
            b.add(bar, 0, m[0], sec.id, 1.5, chooseCurvePath(m[0], difficulty, barSeed, 1.5));
            b.add(bar, 2, m[2], sec.id);
            b.add(bar, 3, m[3], sec.id);
          } else {
            b.add(bar, 0, m[0], sec.id);
            b.add(bar, 1, m[1], sec.id);
            b.add(bar, 2, m[2], sec.id, 1.5, chooseCurvePath(m[2], difficulty, barSeed + 1, 1.5));
          }
        } else if (difficulty === 'normal') {
          if (idx % 3 === 0) {
            const d = getDualCurvePaths(barSeed);
            b.dualHold(bar, 0, d.left, d.right, sec.id, 1.75, d.leftPath, d.rightPath);
            b.add(bar, 2, m[2], sec.id);
            b.add(bar, 2.5, m[1], sec.id);
            b.add(bar, 3, m[3], sec.id);
            if (isLastBar) b.chord(bar, 3.5, pair, sec.id);
          } else {
            b.add(bar, 0, m[0], sec.id, 1.25, chooseCurvePath(m[0], difficulty, barSeed, 1.25));
            b.add(bar, 1.5, m[1], sec.id);
            b.add(bar, 2, m[2], sec.id, 1.25, chooseCurvePath(m[2], difficulty, barSeed + 3, 1.25));
            b.add(bar, 3.5, m[3], sec.id);
          }
        } else {
          if (idx % 2 === 0) {
            b.add(bar, 0, m[0], sec.id, 1.5, chooseCurvePath(m[0], difficulty, barSeed, 1.5));
            b.add(bar, 2, m[2], sec.id);
            b.add(bar, 2.25, stepLane(m[2], 1), sec.id);
            b.add(bar, 2.5, m[3], sec.id);
            b.add(bar, 3, m[1], sec.id);
            b.add(bar, 3.5, m[0], sec.id);
            if (isLastBar || o35 >= 0.35) b.add(bar, 3.75, m[2], sec.id);
          } else {
            b.chord(bar, 0, pair, sec.id);
            b.add(bar, 0.5, m[1], sec.id);
            b.add(bar, 1, m[2], sec.id, 1.25, chooseCurvePath(m[2], difficulty, barSeed + 4, 1.25));
            b.add(bar, 2.5, m[0], sec.id);
            b.add(bar, 3, m[3], sec.id);
            b.add(bar, 3.25, m[2], sec.id);
            b.add(bar, 3.5, m[1], sec.id);
          }
        }
        continue;
      }

      // ---------- CHORUS / DROP / FINALE ----------
      if (isChorus || isDrop) {
        const strongDownbeat = k0 >= 0.38 || o0 >= 0.48 || idx % 2 === 0;
        const strongBackbeat = k2 >= 0.36 || o2 >= 0.45;

        if (difficulty === 'easy') {
          if (idx % 4 === 2) {
            // Sweeping chorus curved hold + crisp taps
            b.add(bar, 0, m[0], sec.id, 1.5, chooseCurvePath(m[0], difficulty, barSeed, 1.5));
            b.add(bar, 2, m[2], sec.id);
            if (o25 >= 0.28 || isSlowGroove) b.add(bar, 2.5, m[1], sec.id);
            b.add(bar, 3, m[3], sec.id);
            if (o35 >= 0.32 || isFinale) b.add(bar, 3.5, m[0], sec.id);
          } else if (idx % 4 === 3 && (isFinale || o0 >= 0.42)) {
            b.chord(bar, 0, pair, sec.id);
            b.add(bar, 1, m[1], sec.id);
            b.add(bar, 2, m[2], sec.id, 1.25, chooseCurvePath(m[2], difficulty, barSeed + 2, 1.25));
            if (o35 >= 0.3) b.add(bar, 3.5, m[3], sec.id);
          } else {
            if (strongDownbeat && (idx % 4 === 0 || isFinale)) b.chord(bar, 0, pair, sec.id);
            else b.add(bar, 0, m[0], sec.id);
            if (o05 >= 0.3 || isSlowGroove) b.add(bar, 0.5, m[1], sec.id);
            b.add(bar, 1, m[2], sec.id);
            if (o15 >= 0.34 || isFinale) b.add(bar, 1.5, m[3], sec.id);
            b.add(bar, 2, m[1], sec.id);
            if (o25 >= 0.3 || isSlowGroove) b.add(bar, 2.5, m[0], sec.id);
            b.add(bar, 3, m[3], sec.id);
            if (o35 >= 0.34) b.add(bar, 3.5, m[2], sec.id);
          }
        } else if (difficulty === 'normal') {
          if (idx % 4 === 2) {
            // Signature sweeping curved hold + energetic 8th-note tail run
            const d = getDualCurvePaths(barSeed);
            if (isFinale || idx % 8 === 6) {
              b.dualHold(bar, 0, d.left, d.right, sec.id, 1.5, d.leftPath, d.rightPath);
            } else {
              b.add(bar, 0, m[0], sec.id, 1.5, chooseCurvePath(m[0], difficulty, barSeed, 1.5));
            }
            b.add(bar, 2, m[2], sec.id);
            b.add(bar, 2.5, m[1], sec.id);
            b.add(bar, 3, m[3], sec.id);
            b.add(bar, 3.5, m[0], sec.id);
            if (isFinale || o35 >= 0.45) b.add(bar, 3.75, stepLane(m[0], 1), sec.id);
          } else {
            if (strongDownbeat) b.chord(bar, 0, pair, sec.id);
            else b.add(bar, 0, m[0], sec.id);
            b.add(bar, 0.5, m[1], sec.id);
            if (isSlowGroove && o05 >= 0.42) b.add(bar, 0.75, stepLane(m[1], 1), sec.id);
            b.add(bar, 1, m[2], sec.id);
            if (o15 >= 0.16 || isFinale || !isFastTrack) b.add(bar, 1.5, m[3], sec.id);

            if (idx % 4 === 1) {
              b.add(bar, 2, m[1], sec.id, 1.25, chooseCurvePath(m[1], difficulty, barSeed + 3, 1.25));
              b.add(bar, 3.5, m[0], sec.id);
            } else {
              if (strongBackbeat && (idx % 2 === 1 || isFinale)) b.chord(bar, 2, pair2, sec.id);
              else b.add(bar, 2, m[2], sec.id);
              b.add(bar, 2.5, m[0], sec.id);
              if (isSlowGroove && o25 >= 0.4) b.add(bar, 2.75, m[3], sec.id);
              b.add(bar, 3, m[1], sec.id);
              b.add(bar, 3.5, m[3], sec.id);
            }
          }
        } else {
          // HARD: Full-throttle K-Pop arcade chorus with 16th-note bursts, frequent jump chords & zig-zag holds!
          if (idx % 4 === 2) {
            b.add(bar, 0, m[0], sec.id, 1.5, chooseCurvePath(m[0], difficulty, barSeed, 1.5));
            b.chord(bar, 2, pair2, sec.id);
            b.add(bar, 2.5, m[1], sec.id);
            b.add(bar, 2.75, stepLane(m[1], 1), sec.id);
            b.add(bar, 3, m[3], sec.id);
            b.add(bar, 3.25, m[2], sec.id);
            b.add(bar, 3.5, m[0], sec.id);
            if (isFinale || !isFastTrack || o35 >= 0.35) b.add(bar, 3.75, m[1], sec.id);
          } else if (idx % 4 === 3 && (isFinale || idx % 8 === 7)) {
            const d = getDualCurvePaths(barSeed);
            b.dualHold(bar, 0, d.left, d.right, sec.id, 1.5, d.leftPath, d.rightPath);
            b.chord(bar, 2, pair, sec.id);
            b.add(bar, 2.5, m[1], sec.id);
            b.add(bar, 3, m[2], sec.id);
            b.add(bar, 3.25, m[3], sec.id);
            b.chord(bar, 3.5, pair2, sec.id);
          } else {
            if (strongDownbeat) b.chord(bar, 0, pair, sec.id);
            else b.add(bar, 0, m[0], sec.id);
            b.add(bar, 0.5, m[1], sec.id);
            if (o05 >= 0.25 || isSlowGroove || isFinale) b.add(bar, 0.75, stepLane(m[1], 1), sec.id);
            b.add(bar, 1, m[2], sec.id);
            if (o1 >= 0.45 && (isFinale || isSlowGroove)) b.add(bar, 1.25, stepLane(m[2], 3), sec.id);
            b.add(bar, 1.5, m[3], sec.id);
            if (o15 >= 0.4 || isSlowGroove) b.add(bar, 1.75, m[0], sec.id);

            if (idx % 4 === 1) {
              b.add(bar, 2, m[2], sec.id, 1.25, chooseCurvePath(m[2], difficulty, barSeed + 5, 1.25));
              b.add(bar, 3.5, m[0], sec.id);
              if (o35 >= 0.32 || isFinale) b.add(bar, 3.75, m[1], sec.id);
            } else {
              if (strongBackbeat || isFinale) b.chord(bar, 2, pair2, sec.id);
              else b.add(bar, 2, m[2], sec.id);
              b.add(bar, 2.5, m[1], sec.id);
              if (o25 >= 0.24 || isSlowGroove || isFinale) b.add(bar, 2.75, m[0], sec.id);
              b.add(bar, 3, m[3], sec.id);
              if (isLastBar || o3 >= 0.42 || isSlowGroove) b.add(bar, 3.25, m[2], sec.id);
              b.add(bar, 3.5, m[0], sec.id);
              if (isLastBar || o35 >= 0.36 || isFinale) b.add(bar, 3.75, m[1], sec.id);
            }
          }
        }
        continue;
      }

      // ---------- PRE-CHORUS / BUILD-UP ----------
      if (isPre) {
        if (difficulty === 'easy') {
          if (isLastBar) {
            b.chord(bar, 0, pair, sec.id);
            b.add(bar, 1, m[1], sec.id);
            b.add(bar, 2, m[2], sec.id);
            b.add(bar, 3, m[3], sec.id);
            b.add(bar, 3.5, m[0], sec.id);
          } else {
            b.add(bar, 0, m[0], sec.id, 1.25, idx % 2 === 0 ? chooseCurvePath(m[0], difficulty, barSeed, 1.25) : undefined);
            b.add(bar, 1.5, m[1], sec.id);
            b.add(bar, 2, m[2], sec.id, idx % 2 === 1 ? 1.25 : 0);
            if (idx % 2 === 0 || o3 >= 0.25) b.add(bar, 3, m[3], sec.id);
          }
        } else if (difficulty === 'normal') {
          if (isLastBar) {
            const d = getDualCurvePaths(barSeed);
            b.dualHold(bar, 0, d.left, d.right, sec.id, 1.5, d.leftPath, d.rightPath);
            b.add(bar, 2, m[0], sec.id);
            b.add(bar, 2.5, m[1], sec.id);
            b.add(bar, 3, m[2], sec.id);
            b.chord(bar, 3.5, pair, sec.id);
          } else {
            b.add(bar, 0, m[0], sec.id, 1.25, chooseCurvePath(m[0], difficulty, barSeed, 1.25));
            b.add(bar, 1.5, m[1], sec.id);
            b.add(bar, 2, m[2], sec.id);
            b.add(bar, 2.5, m[3], sec.id);
            b.add(bar, 3, m[1], sec.id);
            if (o35 >= 0.2 || idx % 2 === 1) b.add(bar, 3.5, m[0], sec.id);
          }
        } else {
          if (isLastBar) {
            b.chord(bar, 0, pair, sec.id);
            b.add(bar, 0.5, m[1], sec.id);
            b.add(bar, 1, m[2], sec.id);
            b.add(bar, 1.5, m[3], sec.id);
            b.add(bar, 2, m[0], sec.id);
            b.add(bar, 2.25, m[1], sec.id);
            b.add(bar, 2.5, m[2], sec.id);
            b.add(bar, 2.75, m[3], sec.id);
            b.chord(bar, 3, pair2, sec.id);
            b.add(bar, 3.5, m[1], sec.id);
            b.chord(bar, 3.75, pair, sec.id);
          } else {
            b.chord(bar, 0, pair, sec.id);
            b.add(bar, 0.5, m[1], sec.id);
            b.add(bar, 1, m[2], sec.id, 1.0, chooseCurvePath(m[2], difficulty, barSeed, 1.25));
            b.add(bar, 2.25, m[0], sec.id);
            b.add(bar, 2.5, m[3], sec.id);
            b.add(bar, 3, m[1], sec.id);
            b.add(bar, 3.25, m[2], sec.id);
            b.add(bar, 3.5, m[3], sec.id);
          }
        }
        continue;
      }

      // ---------- DEFAULT: VERSE ----------
      if (difficulty === 'easy') {
        if (idx % 2 === 1) {
          b.add(bar, 0, m[0], sec.id, 1.25, chooseCurvePath(m[0], difficulty, barSeed, 1.25));
          b.add(bar, 2, m[2], sec.id);
          if (o25 >= 0.34) b.add(bar, 2.5, m[1], sec.id);
          b.add(bar, 3, m[3], sec.id);
        } else {
          if (idx % 4 === 0 && k0 >= 0.42) b.chord(bar, 0, pair, sec.id);
          else b.add(bar, 0, m[0], sec.id);
          b.add(bar, 1, m[1], sec.id);
          b.add(bar, 2, m[2], sec.id, idx % 4 === 2 ? 1.25 : 0, idx % 4 === 2 ? chooseCurvePath(m[2], difficulty, barSeed + 1, 1.25) : undefined);
          if (idx % 4 !== 2) {
            b.add(bar, 3, m[3], sec.id);
            if (o35 >= 0.35 || isSlowGroove) b.add(bar, 3.5, m[0], sec.id);
          }
        }
      } else if (difficulty === 'normal') {
        if (idx % 4 === 1) {
          b.add(bar, 0, m[0], sec.id);
          b.add(bar, 0.5, m[1], sec.id);
          b.add(bar, 1, m[2], sec.id);
          b.add(bar, 2, m[3], sec.id, 1.25, chooseCurvePath(m[3], difficulty, barSeed, 1.25));
          b.add(bar, 3.5, m[0], sec.id);
        } else if (idx % 4 === 3) {
          b.add(bar, 0, m[0], sec.id, 1.25, chooseCurvePath(m[0], difficulty, barSeed + 2, 1.25));
          b.add(bar, 1.5, m[1], sec.id);
          b.add(bar, 2, m[2], sec.id);
          b.add(bar, 2.5, m[3], sec.id);
          b.add(bar, 3, m[1], sec.id);
          b.add(bar, 3.5, m[0], sec.id);
        } else {
          if (k0 >= 0.42 || o0 >= 0.5) b.chord(bar, 0, pair, sec.id);
          else b.add(bar, 0, m[0], sec.id);
          b.add(bar, 0.5, m[2], sec.id);
          b.add(bar, 1, m[1], sec.id);
          if (o15 >= 0.24 || isSlowGroove) b.add(bar, 1.5, m[3], sec.id);
          if (k2 >= 0.44) b.chord(bar, 2, pair2, sec.id);
          else b.add(bar, 2, m[2], sec.id);
          b.add(bar, 2.5, m[0], sec.id);
          b.add(bar, 3, m[3], sec.id);
          if (o35 >= 0.28 || isSlowGroove) b.add(bar, 3.5, m[1], sec.id);
        }
      } else {
        // Hard Verse: energetic 8th groove + syncopated 16th spikes + curved holds!
        if (idx % 4 === 1) {
          b.add(bar, 0, m[0], sec.id, 1.5, chooseCurvePath(m[0], difficulty, barSeed, 1.5));
          b.add(bar, 2, m[2], sec.id);
          b.add(bar, 2.25, m[1], sec.id);
          b.add(bar, 2.5, m[3], sec.id);
          b.add(bar, 3, m[0], sec.id);
          b.add(bar, 3.5, m[2], sec.id);
          if (o35 >= 0.32 || isSlowGroove) b.add(bar, 3.75, m[1], sec.id);
        } else if (idx % 4 === 3) {
          b.chord(bar, 0, pair, sec.id);
          b.add(bar, 0.5, m[1], sec.id);
          b.add(bar, 1, m[2], sec.id);
          b.add(bar, 1.5, m[3], sec.id);
          b.add(bar, 2, m[0], sec.id, 1.25, chooseCurvePath(m[0], difficulty, barSeed + 3, 1.25));
          b.add(bar, 3.5, m[1], sec.id);
        } else {
          if (k0 >= 0.38 || idx % 4 === 0) b.chord(bar, 0, pair, sec.id);
          else b.add(bar, 0, m[0], sec.id);
          b.add(bar, 0.5, m[2], sec.id);
          if (o05 >= 0.36 || isSlowGroove) b.add(bar, 0.75, m[1], sec.id);
          b.add(bar, 1, m[3], sec.id);
          b.add(bar, 1.5, m[1], sec.id);
          if (k2 >= 0.38) b.chord(bar, 2, pair2, sec.id);
          else b.add(bar, 2, m[3], sec.id);
          b.add(bar, 2.5, m[2], sec.id);
          if (o25 >= 0.34 || isSlowGroove) b.add(bar, 2.75, m[0], sec.id);
          b.add(bar, 3, m[1], sec.id);
          b.add(bar, 3.5, m[3], sec.id);
          if (o35 >= 0.38) b.add(bar, 3.75, m[2], sec.id);
        }
      }
    }
  }

  return b.getNotes();
}

/** Upgraded signature chart for Hearts2Hearts — ICONIC HEART (150 BPM). */
function buildIconicHeartChart(song: SongTrack, difficulty: Difficulty): Note[] {
  const b = createBuilder(song);

  // 1. INTRO — Bar 0..1
  if (difficulty === 'easy') {
    b.add(0, 2, 0, 'intro', 1.25, [1]);
    b.add(1, 0, 1, 'intro', 1.25, [2]);
    b.add(1, 2, 3, 'intro', 1.25);
  } else if (difficulty === 'normal') {
    b.add(0, 1, 0, 'intro', 1.25, [1]);
    b.add(1, 0, 1, 'intro');
    b.add(1, 0.5, 2, 'intro');
    b.add(1, 1, 3, 'intro');
    b.add(1, 2, 2, 'intro', 1.5, [1, 0]);
  } else {
    b.add(0, 1, 0, 'intro', 1.25, [1, 2]);
    b.chord(1, 0, [0, 3], 'intro');
    b.add(1, 0.5, 1, 'intro');
    b.add(1, 1, 2, 'intro');
    b.add(1, 1.5, 3, 'intro');
    b.add(1, 2, 2, 'intro', 1.5, [0, 1]);
  }

  // 2. OPENING DROP — Bar 2..9
  for (let bar = 2; bar < 10; bar++) {
    const m = MOTIFS[(bar - 2) % MOTIFS.length];
    const pair = CHORD_PAIRS[bar % CHORD_PAIRS.length];
    if (difficulty === 'easy') {
      if (bar === 4 || bar === 8) {
        b.add(bar, 0, m[0], 'drop', 1.5, chooseCurvePath(m[0], difficulty, bar, 1.5));
        b.add(bar, 2, m[2], 'drop');
        b.add(bar, 3, m[3], 'drop');
      } else {
        if (bar === 2 || bar === 6) b.chord(bar, 0, pair, 'drop');
        else b.add(bar, 0, m[0], 'drop');
        b.add(bar, 1, m[1], 'drop');
        b.add(bar, 2, m[2], 'drop');
        b.add(bar, 3, m[3], 'drop');
        if (bar % 2 === 1) b.add(bar, 3.5, m[0], 'drop');
      }
    } else if (difficulty === 'normal') {
      if (bar === 5 || bar === 9) {
        const d = getDualCurvePaths(bar);
        b.dualHold(bar, 0, d.left, d.right, 'drop', 1.75, d.leftPath, d.rightPath);
        b.chord(bar, 2, [1, 2], 'drop');
        b.add(bar, 2.5, 0, 'drop');
        b.add(bar, 3, 3, 'drop');
        b.add(bar, 3.5, 1, 'drop');
      } else if (bar === 3 || bar === 7) {
        b.add(bar, 0, m[0], 'drop', 1.25, chooseCurvePath(m[0], difficulty, bar, 1.25));
        b.add(bar, 1.5, m[1], 'drop');
        b.add(bar, 2, m[2], 'drop');
        b.add(bar, 2.5, m[3], 'drop');
        b.add(bar, 3, m[0], 'drop');
        b.add(bar, 3.5, m[1], 'drop');
      } else {
        b.chord(bar, 0, pair, 'drop');
        b.add(bar, 0.5, m[1], 'drop');
        b.add(bar, 1, m[2], 'drop');
        b.add(bar, 1.5, m[3], 'drop');
        b.add(bar, 2, m[0], 'drop');
        b.add(bar, 2.5, m[2], 'drop');
        b.add(bar, 3, m[1], 'drop');
        b.add(bar, 3.5, m[3], 'drop');
      }
    } else {
      if (bar === 5 || bar === 9) {
        b.add(bar, 0, m[0], 'drop', 1.5, chooseCurvePath(m[0], difficulty, bar, 1.5));
        b.chord(bar, 2, [1, 2], 'drop');
        b.add(bar, 2.5, 0, 'drop');
        b.add(bar, 2.75, 1, 'drop');
        b.add(bar, 3, 3, 'drop');
        b.add(bar, 3.25, 2, 'drop');
        b.chord(bar, 3.5, [0, 3], 'drop');
      } else {
        b.chord(bar, 0, pair, 'drop');
        b.add(bar, 0.5, m[1], 'drop');
        b.add(bar, 1, m[2], 'drop');
        b.add(bar, 1.5, m[3], 'drop');
        if (bar === 4 || bar === 8) {
          b.add(bar, 2, m[3], 'drop', 1.25, chooseCurvePath(m[3], difficulty, bar + 1, 1.25));
          b.add(bar, 3.5, m[0], 'drop');
          b.add(bar, 3.75, m[1], 'drop');
        } else {
          b.chord(bar, 2, CHORD_PAIRS[(bar + 1) % CHORD_PAIRS.length], 'drop');
          b.add(bar, 2.5, m[1], 'drop');
          if (bar % 2 === 1) b.add(bar, 2.75, m[2], 'drop');
          b.add(bar, 3, m[0], 'drop');
          b.add(bar, 3.5, m[3], 'drop');
          if (bar % 2 === 0) b.add(bar, 3.75, m[2], 'drop');
        }
      }
    }
  }

  // 3. VERSE 1 — Bar 10..17
  for (let bar = 10; bar < 18; bar++) {
    const m = MOTIFS[(bar - 10) % MOTIFS.length];
    if (difficulty === 'easy') {
      if (bar % 2 === 1) {
        b.add(bar, 0, m[0], 'verse1', 1.25, chooseCurvePath(m[0], difficulty, bar, 1.25));
        b.add(bar, 2, m[2], 'verse1');
        b.add(bar, 3, m[3], 'verse1');
      } else {
        b.add(bar, 0, m[0], 'verse1');
        b.add(bar, 1, m[1], 'verse1');
        b.add(bar, 2, m[2], 'verse1');
        b.add(bar, 3, m[3], 'verse1');
      }
    } else if (difficulty === 'normal') {
      if (bar % 2 === 1) {
        b.add(bar, 0, m[0], 'verse1');
        b.add(bar, 0.5, m[1], 'verse1');
        b.add(bar, 1, m[2], 'verse1');
        b.add(bar, 2, m[3], 'verse1', 1.25, chooseCurvePath(m[3], difficulty, bar, 1.25));
        b.add(bar, 3.5, m[0], 'verse1');
      } else {
        b.chord(bar, 0, CHORD_PAIRS[bar % CHORD_PAIRS.length], 'verse1');
        b.add(bar, 0.5, m[1], 'verse1');
        b.add(bar, 1, m[2], 'verse1');
        b.add(bar, 2, m[3], 'verse1');
        b.add(bar, 2.5, m[1], 'verse1');
        b.add(bar, 3, m[0], 'verse1');
        b.add(bar, 3.5, m[2], 'verse1');
      }
    } else {
      if (bar === 11 || bar === 15) {
        b.add(bar, 0, m[0], 'verse1', 1.5, chooseCurvePath(m[0], difficulty, bar, 1.5));
        b.chord(bar, 2, CHORD_PAIRS[bar % CHORD_PAIRS.length], 'verse1');
        b.add(bar, 2.5, m[1], 'verse1');
        b.add(bar, 2.75, m[2], 'verse1');
        b.add(bar, 3, m[3], 'verse1');
        b.add(bar, 3.5, m[0], 'verse1');
      } else {
        b.chord(bar, 0, CHORD_PAIRS[bar % CHORD_PAIRS.length], 'verse1');
        b.add(bar, 0.5, m[2], 'verse1');
        b.add(bar, 1, m[1], 'verse1');
        b.add(bar, 1.5, m[3], 'verse1');
        b.chord(bar, 2, CHORD_PAIRS[(bar + 1) % CHORD_PAIRS.length], 'verse1');
        b.add(bar, 2.5, m[2], 'verse1');
        b.add(bar, 3, m[0], 'verse1');
        b.add(bar, 3.5, m[1], 'verse1');
        if (bar % 2 === 1) b.add(bar, 3.75, m[3], 'verse1');
      }
    }
  }

  // 4. PRE-CHORUS 1 — Bar 18..25
  for (let bar = 18; bar < 26; bar++) {
    const lane = ((bar - 18) % 4) as Lane;
    const alt = ((lane + 2) % 4) as Lane;
    if (difficulty === 'easy') {
      b.add(bar, 0, lane, 'pre1', 1.25, bar % 2 === 0 ? chooseCurvePath(lane, difficulty, bar, 1.25) : undefined);
      b.add(bar, 1.5, alt, 'pre1');
      b.add(bar, 2, stepLane(alt, 1), 'pre1', 1.25);
    } else if (difficulty === 'normal') {
      b.add(bar, 0, lane, 'pre1', 1.25, chooseCurvePath(lane, difficulty, bar, 1.25));
      b.add(bar, 1.5, alt, 'pre1');
      b.add(bar, 2, stepLane(alt, 1), 'pre1', 1.0, bar % 2 === 1 ? chooseCurvePath(stepLane(alt, 1), difficulty, bar + 1, 1.0) : undefined);
      b.add(bar, 3.5, stepLane(lane, 1), 'pre1');
    } else {
      b.chord(bar, 0, [lane, alt], 'pre1');
      b.add(bar, 0.5, stepLane(lane, 1), 'pre1');
      b.add(bar, 1, stepLane(alt, 1), 'pre1', 1.25, chooseCurvePath(stepLane(alt, 1), difficulty, bar + 2, 1.25));
      b.add(bar, 2.5, lane, 'pre1');
      b.add(bar, 3, alt, 'pre1');
      b.add(bar, 3.25, stepLane(alt, 1), 'pre1');
      b.add(bar, 3.5, stepLane(lane, 1), 'pre1');
    }
  }

  // 5. BUILD-UP 1 — Bar 26..33
  for (let bar = 26; bar < 34; bar++) {
    const m = MOTIFS[(bar - 26) % MOTIFS.length];
    if (bar === 32 || bar === 33) {
      if (bar === 32) {
        const d = getDualCurvePaths(bar);
        b.dualHold(bar, 0, d.left, d.right, 'build1', 2.0, d.leftPath, d.rightPath);
        if (difficulty !== 'easy') {
          b.add(bar, 2.5, 1, 'build1');
          b.add(bar, 3, 2, 'build1');
          b.add(bar, 3.5, 0, 'build1');
        }
      } else {
        b.chord(bar, 0, [0, 3], 'build1');
        b.add(bar, 1, 1, 'build1');
        b.add(bar, 2, 2, 'build1');
        if (difficulty !== 'easy') {
          b.add(bar, 2.5, 1, 'build1');
          b.add(bar, 3, 0, 'build1');
          b.chord(bar, 3.5, [1, 3], 'build1');
        }
        if (difficulty === 'hard') {
          b.add(bar, 0.5, 2, 'build1');
          b.add(bar, 1.5, 3, 'build1');
          b.add(bar, 2.25, 0, 'build1');
          b.add(bar, 2.75, 2, 'build1');
          b.add(bar, 3.25, 1, 'build1');
        }
      }
      continue;
    }

    if (difficulty === 'easy') {
      b.add(bar, 0, m[0], 'build1', bar % 2 === 0 ? 1.25 : 0, bar % 2 === 0 ? chooseCurvePath(m[0], difficulty, bar, 1.25) : undefined);
      b.add(bar, 1.5, m[1], 'build1');
      b.add(bar, 2, m[2], 'build1');
      b.add(bar, 3, m[3], 'build1');
    } else if (difficulty === 'normal') {
      b.chord(bar, 0, CHORD_PAIRS[bar % CHORD_PAIRS.length], 'build1');
      b.add(bar, 0.5, m[1], 'build1');
      b.add(bar, 1, m[2], 'build1', 1.25, bar % 2 === 0 ? chooseCurvePath(m[2], difficulty, bar, 1.25) : undefined);
      b.add(bar, 2.5, m[0], 'build1');
      b.add(bar, 3, m[3], 'build1');
      b.add(bar, 3.5, m[1], 'build1');
    } else {
      b.chord(bar, 0, CHORD_PAIRS[bar % CHORD_PAIRS.length], 'build1');
      b.add(bar, 0.5, m[1], 'build1');
      b.add(bar, 1, m[2], 'build1');
      b.add(bar, 1.5, m[3], 'build1');
      b.add(bar, 2, m[0], 'build1');
      b.add(bar, 2.5, m[1], 'build1');
      b.add(bar, 2.75, m[2], 'build1');
      b.add(bar, 3, m[3], 'build1');
      b.add(bar, 3.5, m[0], 'build1');
    }
  }

  // 6. CHORUS 1 — Bar 34..49
  addChorusSection(b, 34, 50, 'chorus1', difficulty, false);

  // 7. VERSE 2 — Bar 50..57
  for (let bar = 50; bar < 58; bar++) {
    const m = MOTIFS[(bar - 50 + 2) % MOTIFS.length];
    if (difficulty === 'easy') {
      b.add(bar, 0, m[0], 'verse2', bar % 2 === 0 ? 1.25 : 0, bar % 2 === 0 ? chooseCurvePath(m[0], difficulty, bar, 1.25) : undefined);
      b.add(bar, 1.5, m[1], 'verse2');
      b.add(bar, 2, m[2], 'verse2');
      b.add(bar, 3, m[3], 'verse2');
      if (bar % 2 === 1) b.add(bar, 3.5, m[0], 'verse2');
    } else if (difficulty === 'normal') {
      b.chord(bar, 0, CHORD_PAIRS[bar % CHORD_PAIRS.length], 'verse2');
      b.add(bar, 0.5, m[1], 'verse2');
      b.add(bar, 1, m[2], 'verse2');
      b.add(bar, 1.5, m[3], 'verse2');
      if (bar % 2 === 0) {
        b.add(bar, 2, m[0], 'verse2', 1.25, chooseCurvePath(m[0], difficulty, bar, 1.25));
        b.add(bar, 3.5, m[1], 'verse2');
      } else {
        b.add(bar, 2, m[0], 'verse2');
        b.add(bar, 2.5, m[2], 'verse2');
        b.add(bar, 3, m[1], 'verse2');
        b.add(bar, 3.5, m[3], 'verse2');
      }
    } else {
      if (bar === 53 || bar === 57) {
        b.add(bar, 0, m[0], 'verse2', 1.5, chooseCurvePath(m[0], difficulty, bar, 1.5));
        b.chord(bar, 2, [0, 3], 'verse2');
        b.add(bar, 2.5, m[1], 'verse2');
        b.add(bar, 2.75, m[2], 'verse2');
        b.add(bar, 3, m[3], 'verse2');
        b.add(bar, 3.5, m[1], 'verse2');
      } else {
        b.chord(bar, 0, CHORD_PAIRS[bar % CHORD_PAIRS.length], 'verse2');
        b.add(bar, 0.5, m[1], 'verse2');
        b.add(bar, 1, m[2], 'verse2');
        b.add(bar, 1.5, m[0], 'verse2');
        b.chord(bar, 2, CHORD_PAIRS[(bar + 1) % CHORD_PAIRS.length], 'verse2');
        b.add(bar, 2.5, m[2], 'verse2');
        b.add(bar, 3, m[1], 'verse2');
        b.add(bar, 3.5, m[3], 'verse2');
        b.add(bar, 3.75, m[0], 'verse2');
      }
    }
  }

  // 8. BUILD-UP 2 — Bar 58..65
  for (let bar = 58; bar < 66; bar++) {
    const m = MOTIFS[(bar - 58 + 3) % MOTIFS.length];
    if (bar === 64 || bar === 65) {
      if (bar === 64) {
        const d = getDualCurvePaths(bar + 2);
        b.dualHold(bar, 0, d.left, d.right, 'build2', 1.75, d.leftPath, d.rightPath);
        if (difficulty !== 'easy') {
          b.add(bar, 2, m[0], 'build2');
          b.add(bar, 2.5, m[1], 'build2');
          b.add(bar, 3, m[2], 'build2');
        }
      } else {
        b.chord(bar, 0, [1, 2], 'build2');
        b.add(bar, 1, 0, 'build2');
        b.add(bar, 2, 3, 'build2');
        if (difficulty !== 'easy') {
          b.add(bar, 2.5, 2, 'build2');
          b.add(bar, 3, 1, 'build2');
          b.chord(bar, 3.5, [0, 3], 'build2');
        }
        if (difficulty === 'hard') {
          b.add(bar, 0.5, 3, 'build2');
          b.add(bar, 1.5, 2, 'build2');
          b.add(bar, 2.25, 1, 'build2');
          b.add(bar, 2.75, 0, 'build2');
          b.add(bar, 3.25, 3, 'build2');
        }
      }
      continue;
    }

    if (difficulty === 'easy') {
      b.add(bar, 0, m[0], 'build2', 1.25);
      b.add(bar, 1.5, m[1], 'build2');
      b.add(bar, 2, m[2], 'build2', bar % 2 === 1 ? 1.25 : 0, bar % 2 === 1 ? chooseCurvePath(m[2], difficulty, bar, 1.25) : undefined);
      if (bar % 2 === 0) b.add(bar, 3, m[3], 'build2');
    } else if (difficulty === 'normal') {
      b.add(bar, 0, m[0], 'build2');
      b.add(bar, 0.5, m[1], 'build2');
      b.add(bar, 1, m[2], 'build2');
      b.add(bar, 2, m[3], 'build2', 1.25, chooseCurvePath(m[3], difficulty, bar, 1.25));
      b.add(bar, 3.5, m[0], 'build2');
    } else {
      b.chord(bar, 0, CHORD_PAIRS[bar % CHORD_PAIRS.length], 'build2');
      b.add(bar, 0.5, m[2], 'build2');
      b.add(bar, 1, m[1], 'build2', 1.25, chooseCurvePath(m[1], difficulty, bar, 1.25));
      b.add(bar, 2.5, m[0], 'build2');
      b.add(bar, 3, m[2], 'build2');
      b.add(bar, 3.25, m[3], 'build2');
      b.add(bar, 3.5, m[1], 'build2');
    }
  }

  // 9. CHORUS 2 — Bar 66..81
  addChorusSection(b, 66, 82, 'chorus2', difficulty, false);

  // 10. BRIDGE — Bar 82..95
  for (let bar = 82; bar < 96; bar++) {
    const lane = ((bar - 82) % 4) as Lane;
    const isQuiet = bar >= 92;
    if (isQuiet) {
      if (bar === 92) b.add(bar, 0, 1, 'bridge', 2.25, chooseCurvePath(1, difficulty, bar, 2.25));
      if (bar === 93) b.add(bar, 0, 2, 'bridge', 2.25, chooseCurvePath(2, difficulty, bar, 2.25));
      if (bar === 94) {
        const d = getDualCurvePaths(bar);
        b.dualHold(bar, 0, d.left, d.right, 'bridge', 2.0, d.leftPath, d.rightPath);
      }
      if (bar === 95) {
        b.chord(bar, 0, [0, 3], 'bridge');
        b.chord(bar, 2, [1, 2], 'bridge');
        if (difficulty === 'hard') {
          b.add(bar, 2.5, 0, 'bridge');
          b.add(bar, 2.75, 1, 'bridge');
          b.add(bar, 3, 2, 'bridge');
          b.add(bar, 3.25, 3, 'bridge');
          b.chord(bar, 3.5, [0, 3], 'bridge');
        }
      }
      continue;
    }

    if (difficulty === 'easy') {
      b.add(bar, 0, lane, 'bridge', 1.5, chooseCurvePath(lane, difficulty, bar, 1.5));
      b.add(bar, 2, stepLane(lane, 2), 'bridge');
      b.add(bar, 3, stepLane(lane, 1), 'bridge');
    } else if (difficulty === 'normal') {
      b.add(bar, 0, lane, 'bridge', 1.25, chooseCurvePath(lane, difficulty, bar, 1.25));
      b.add(bar, 1.5, stepLane(lane, 1), 'bridge');
      b.add(bar, 2, stepLane(lane, 2), 'bridge', 1.25, chooseCurvePath(stepLane(lane, 2), difficulty, bar + 1, 1.25));
      b.add(bar, 3.5, lane, 'bridge');
    } else {
      const m = MOTIFS[(bar - 82) % MOTIFS.length];
      b.add(bar, 0, m[0], 'bridge', 1.5, chooseCurvePath(m[0], difficulty, bar, 1.5));
      b.chord(bar, 2, CHORD_PAIRS[bar % CHORD_PAIRS.length], 'bridge');
      b.add(bar, 2.5, m[3], 'bridge');
      b.add(bar, 2.75, m[2], 'bridge');
      b.add(bar, 3, m[1], 'bridge');
      b.add(bar, 3.5, m[0], 'bridge');
    }
  }

  // 11. FINAL CHORUS — Bar 96..111
  addChorusSection(b, 96, 112, 'final', difficulty, true);

  // 12. OUTRO — Bar 112..114
  const dOut = getDualCurvePaths(1);
  b.dualHold(112, 0, dOut.left, dOut.right, 'outro', 2.0, dOut.leftPath, dOut.rightPath);
  if (difficulty === 'easy') {
    b.add(113, 0, 1, 'outro', 2.0, [2]);
  } else {
    b.chord(113, 0, [0, 3], 'outro');
    const dEnd = getDualCurvePaths(0);
    b.dualHold(114, 0, dEnd.left, dEnd.right, 'outro', 2.0, dEnd.leftPath, dEnd.rightPath);
  }

  return b.getNotes();
}

function addChorusSection(
  b: PatternBuilder,
  startBar: number,
  endBar: number,
  sectionId: string,
  difficulty: Difficulty,
  isFinale: boolean
): void {
  for (let bar = startBar; bar < endBar; bar++) {
    const idx = bar - startBar;
    const m = MOTIFS[idx % MOTIFS.length];
    const pair = CHORD_PAIRS[idx % CHORD_PAIRS.length];
    const pair2 = CHORD_PAIRS[(idx + 1) % CHORD_PAIRS.length];
    const isDrop = idx % 4 === 0;
    const isBreak = idx === 6 || idx === 14;

    if (difficulty === 'easy') {
      if (idx % 4 === 2) {
        b.add(bar, 0, m[0], sectionId, 1.5, chooseCurvePath(m[0], difficulty, bar, 1.5));
        b.add(bar, 2, m[2], sectionId);
        b.add(bar, 3, m[3], sectionId);
        if (isFinale) b.add(bar, 3.5, m[1], sectionId);
      } else {
        if (isDrop || (isFinale && idx % 2 === 0)) b.chord(bar, 0, pair, sectionId);
        else b.add(bar, 0, m[0], sectionId);
        b.add(bar, 1, m[1], sectionId);
        if (!isBreak && (idx % 2 === 1 || isFinale)) b.add(bar, 1.5, m[3], sectionId);
        b.add(bar, 2, m[2], sectionId);
        b.add(bar, 3, m[0], sectionId);
        if (idx % 2 === 0 && !isBreak) b.add(bar, 3.5, m[1], sectionId);
      }
    } else if (difficulty === 'normal') {
      if (idx % 4 === 2) {
        const d = getDualCurvePaths(bar);
        if (isFinale || idx % 8 === 6) {
          b.dualHold(bar, 0, d.left, d.right, sectionId, 1.5, d.leftPath, d.rightPath);
        } else {
          b.add(bar, 0, m[0], sectionId, 1.5, chooseCurvePath(m[0], difficulty, bar, 1.5));
        }
        b.add(bar, 2, m[2], sectionId);
        b.add(bar, 2.5, m[1], sectionId);
        b.add(bar, 3, m[3], sectionId);
        b.add(bar, 3.5, m[0], sectionId);
      } else if (idx % 4 === 1) {
        b.add(bar, 0, m[0], sectionId);
        b.add(bar, 0.5, m[1], sectionId);
        b.add(bar, 1, m[2], sectionId);
        b.add(bar, 1.5, m[3], sectionId);
        b.add(bar, 2, m[0], sectionId, 1.25, chooseCurvePath(m[0], difficulty, bar, 1.25));
        b.add(bar, 3.5, m[2], sectionId);
      } else {
        b.chord(bar, 0, pair, sectionId);
        b.add(bar, 0.5, m[1], sectionId);
        b.add(bar, 1, m[2], sectionId);
        b.add(bar, 1.5, m[3], sectionId);
        if (isBreak) {
          b.chord(bar, 2, [1, 2], sectionId);
          b.add(bar, 3, m[3], sectionId, 0.75);
        } else {
          if (isFinale || idx % 2 === 1) b.chord(bar, 2, pair2, sectionId);
          else b.add(bar, 2, m[2], sectionId);
          b.add(bar, 2.5, m[1], sectionId);
          b.add(bar, 3, m[3], sectionId);
          b.add(bar, 3.5, m[0], sectionId);
        }
      }
    } else {
      // HARD flagship chorus at 150 BPM: thrilling, musical, rapid!
      if (idx % 4 === 2) {
        b.add(bar, 0, m[0], sectionId, 1.5, chooseCurvePath(m[0], difficulty, bar, 1.5));
        b.chord(bar, 2, pair2, sectionId);
        b.add(bar, 2.5, m[1], sectionId);
        b.add(bar, 2.75, stepLane(m[1], 1), sectionId);
        b.add(bar, 3, m[0], sectionId);
        b.add(bar, 3.5, m[3], sectionId);
        if (isFinale) b.add(bar, 3.75, m[2], sectionId);
      } else if (isFinale && idx % 4 === 3) {
        const d = getDualCurvePaths(bar);
        b.dualHold(bar, 0, d.left, d.right, sectionId, 1.5, d.leftPath, d.rightPath);
        b.chord(bar, 2, [1, 2], sectionId);
        b.add(bar, 2.5, 0, sectionId);
        b.add(bar, 2.75, 1, sectionId);
        b.add(bar, 3, 2, sectionId);
        b.add(bar, 3.25, 3, sectionId);
        b.chord(bar, 3.5, [0, 3], sectionId);
      } else {
        b.chord(bar, 0, pair, sectionId);
        b.add(bar, 0.5, m[1], sectionId);
        if (isFinale || idx % 2 === 0) b.add(bar, 0.75, stepLane(m[1], 1), sectionId);
        b.add(bar, 1, m[2], sectionId);
        b.add(bar, 1.5, m[3], sectionId);
        if (isBreak) {
          b.chord(bar, 2, [1, 2], sectionId);
          b.add(bar, 2.5, m[0], sectionId);
          b.add(bar, 2.75, m[1], sectionId);
          b.add(bar, 3, m[3], sectionId, 0.75);
        } else if (idx % 4 === 1) {
          b.add(bar, 2, m[2], sectionId, 1.25, chooseCurvePath(m[2], difficulty, bar + 3, 1.25));
          b.add(bar, 3.5, m[0], sectionId);
          b.add(bar, 3.75, m[1], sectionId);
        } else {
          b.chord(bar, 2, pair2, sectionId);
          b.add(bar, 2.5, m[1], sectionId);
          if (isFinale || idx % 2 === 1) b.add(bar, 2.75, m[2], sectionId);
          b.add(bar, 3, m[0], sectionId);
          b.add(bar, 3.5, m[3], sectionId);
          if (isFinale) b.add(bar, 3.75, m[1], sectionId);
        }
      }
    }
  }
}

export function getChartNoteCount(song: SongTrack, difficulty: Difficulty): number {
  return buildChart(song, difficulty).length;
}
