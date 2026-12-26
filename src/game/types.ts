export type GameMode =
  | 'TITLE_MENU'
  | 'LOADING'
  | 'COUNTDOWN'
  | 'PLAYING'
  | 'PAUSED'
  | 'ROUND_SUMMARY';

export type MenuPage = 'LOBBY' | 'SONG_SELECT' | 'DIFFICULTY_SELECT';

export type Difficulty = 'easy' | 'normal' | 'hard';

export type JudgmentType = 'PERFECT' | 'GREAT' | 'GOOD' | 'MISS';

export type RankGrade = 'S+' | 'S' | 'A' | 'B' | 'C';

export interface HoldWaypoint {
  /** Time offset from note.timeMs in ms (0 < offsetMs <= durationMs). */
  offsetMs: number;
  /** Target lane (0..3). */
  lane: 0 | 1 | 2 | 3;
}

export interface Note {
  id: number;
  lane: 0 | 1 | 2 | 3;
  /** Exact target hit time in ms relative to song start (0ms). */
  timeMs: number;
  /** 0 for tap note, >0 for hold/sustain note duration in ms. */
  durationMs: number;
  sectionId: string;
  /** Optional waypoints for curving/sliding hold notes (monotonic offsetMs). */
  bendPoints?: HoldWaypoint[];
  /** True for upward-swipe flick notes converted from adjacent tap chords. */
  flick?: boolean;
}

/**
 * Computes the continuous lane position (0..3) along a straight or curving hold note.
 * Uses smooth cosine ease-in-out between waypoints so both ribbon visuals and hit
 * tracking follow the exact same silky S-curve geometry.
 */
export function getHoldLaneAtTime(note: Note, timeMs: number): number {
  if (!note.bendPoints || note.bendPoints.length === 0 || note.durationMs <= 0) {
    return note.lane;
  }
  const offset = timeMs - note.timeMs;
  if (offset <= 0) return note.lane;

  let prevOff = 0;
  let prevLane = note.lane;
  for (let i = 0; i < note.bendPoints.length; i++) {
    const wp = note.bendPoints[i];
    if (offset <= wp.offsetMs) {
      const span = Math.max(1, wp.offsetMs - prevOff);
      const t = Math.max(0, Math.min(1, (offset - prevOff) / span));
      // Smooth S-curve ease between waypoints
      const eased = 0.5 - 0.5 * Math.cos(Math.PI * t);
      return prevLane + (wp.lane - prevLane) * eased;
    }
    prevOff = wp.offsetMs;
    prevLane = wp.lane;
  }
  return prevLane;
}

export function getHoldEndLane(note: Note): 0 | 1 | 2 | 3 {
  if (!note.bendPoints || note.bendPoints.length === 0) return note.lane;
  return note.bendPoints[note.bendPoints.length - 1].lane;
}

export interface SongSection {
  id: string;
  label: string;
  startBar: number;
  endBar: number;
  energy: number; // 0.3 .. 1.0
  mode: 'group' | 'cards';
}

export interface LyricCue {
  timeMs: number;
  endMs: number;
  text: string;
  accent?: boolean;
}

export type AlbumId = 'the-chase' | 'focus' | 'rude' | 'lemon-tang' | 'iconic-heart';

export const ALBUM_META: Record<
  AlbumId,
  { label: string; shortLabel: string; accent: string }
> = {
  'the-chase': {
    label: 'The Chase · 1st Single',
    shortLabel: 'The Chase',
    accent: '#93c5fd',
  },
  focus: {
    label: 'FOCUS · 1st Mini Album',
    shortLabel: 'FOCUS',
    accent: '#38bdf8',
  },
  rude: {
    label: 'RUDE! · Digital Single',
    shortLabel: 'RUDE!',
    accent: '#f472b6',
  },
  'lemon-tang': {
    label: 'Lemon Tang · 2nd Mini Album',
    shortLabel: 'Lemon Tang',
    accent: '#fde047',
  },
  'iconic-heart': {
    label: 'ICONIC HEART · 1st JP Single',
    shortLabel: 'ICONIC HEART',
    accent: '#a5b4fc',
  },
};

export interface PhotoAsset {
  id: string;
  src: string;
  title: string;
  subtitle: string;
  orientation: 'landscape' | 'portrait';
  album: AlbumId;
  /** True for photobook spread frames with thin black outer padding. */
  cropBorder?: boolean;
}

export interface SongTrack {
  id: string;
  title: string;
  artist: string;
  audioSrc: string;
  bpm: number;
  firstBeatMs: number;
  durationMs: number;
  previewStartMs: number;
  previewDurationMs: number;
  coverPhotoId: string;
  album: AlbumId;
  albumLabel: string;
  accentColor: string;
  vibe: string;
  sections: SongSection[];
  lyrics: LyricCue[];
}

export interface UserSettings {
  /** Note approach speed multiplier (1.0 .. 5.0). */
  noteSpeed: number;
  /** Audio offset calibration in ms (-200 .. +200). */
  audioOffsetMs: number;
  /** Music gain (0 .. 1). */
  musicVolume: number;
  /** Hit SFX gain (0 .. 1). */
  sfxVolume: number;
  /** Background dimming scrim opacity (0.25 .. 0.85). */
  bgDimOpacity: number;
  /** Neon visual glow intensity (0.35 .. 1.25). */
  neonIntensity: number;
  /** Automatic slideshow switching across song sections. */
  slideshowEnabled: boolean;
  /** Selected photo ID when slideshowEnabled is false (or preferred featured photo). */
  selectedPhotoId: string;
  /** Optional key cap label visibility inside receptors. */
  showKeyHints: boolean;
  /** Reduce screen shake / heavy beat zoom effects. */
  reducedEffects: boolean;
}

export interface DifficultyRecord {
  bestScore: number;
  bestAccuracy: number;
  bestCombo: number;
  bestRank: RankGrade;
  fullCombo: boolean;
  plays: number;
}

export interface GameStats {
  score: number;
  combo: number;
  maxCombo: number;
  perfect: number;
  great: number;
  good: number;
  miss: number;
  accuracy: number;
  life: number; // 0 .. 100
  lastJudgment: JudgmentType | null;
  lastDeltaMs: number;
  fever: boolean;
  totalNotes: number;
  progress: number; // 0 .. 1
  sectionLabel: string;
  currentLyric: string | null;
}

export interface JudgmentWindows {
  perfect: number;
  great: number;
  good: number;
  miss: number;
}

export const LANE_KEYS: readonly string[] = ['d', 'f', 'j', 'k'];
export const LANE_LABELS: readonly string[] = ['D', 'F', 'J', 'K'];
export const LANE_COLORS: readonly string[] = [
  '#38bdf8', // Sky Blue
  '#e0f2fe', // Pearl Ice White
  '#22d3ee', // Electric Aqua
  '#a5b4fc', // Iridescent Periwinkle
];
