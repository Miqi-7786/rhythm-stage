import type { Difficulty, DifficultyRecord, RankGrade, UserSettings } from './types';

const SETTINGS_KEY = 'h2h_iconic_heart_settings_v1';
const LEGACY_RECORDS_KEY = 'h2h_iconic_heart_records_v1';
const RECORDS_KEY = 'h2h_playlist_records_v3';

export const SCORE_MAX = 1_000_000;

export const RANK_SCORE_NODES: { label: Exclude<RankGrade, 'C'>; threshold: number }[] = [
  { label: 'B', threshold: 63 },
  { label: 'A', threshold: 75 },
  { label: 'S', threshold: 86 },
  { label: 'S+', threshold: 95 },
];

export const DEFAULT_SETTINGS: UserSettings = {
  noteSpeed: 2.8,
  audioOffsetMs: 0,
  musicVolume: 0.85,
  sfxVolume: 0.85,
  bgDimOpacity: 0.48,
  neonIntensity: 0.95,
  slideshowEnabled: true,
  selectedPhotoId: 'group-starry',
  showKeyHints: true,
  reducedEffects: false,
};

const RANK_ORDER: Record<RankGrade, number> = {
  C: 1,
  B: 2,
  A: 3,
  S: 4,
  'S+': 5,
};

export function loadSettings(): UserSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<UserSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      noteSpeed: clamp(Number(parsed.noteSpeed ?? DEFAULT_SETTINGS.noteSpeed), 1.0, 5.0),
      audioOffsetMs: clamp(Math.round(Number(parsed.audioOffsetMs ?? 0)), -200, 200),
      musicVolume: clamp(Number(parsed.musicVolume ?? DEFAULT_SETTINGS.musicVolume), 0, 1),
      sfxVolume: clamp(Number(parsed.sfxVolume ?? DEFAULT_SETTINGS.sfxVolume), 0, 1),
      bgDimOpacity: clamp(Number(parsed.bgDimOpacity ?? DEFAULT_SETTINGS.bgDimOpacity), 0.25, 0.85),
      neonIntensity: clamp(Number(parsed.neonIntensity ?? DEFAULT_SETTINGS.neonIntensity), 0.35, 1.25),
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: UserSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

/** Keyed by `${songId}:${difficulty}` */
export type RecordMap = Record<string, DifficultyRecord>;

export function recordKey(songId: string, difficulty: Difficulty): string {
  return `${songId}:${difficulty}`;
}

export function loadRecords(): RecordMap {
  try {
    const rawV2 = localStorage.getItem(RECORDS_KEY);
    if (rawV2) {
      return JSON.parse(rawV2) as RecordMap;
    }
    // Graceful migration from v1 single-song records
    const rawV1 = localStorage.getItem(LEGACY_RECORDS_KEY);
    if (rawV1) {
      const legacy = JSON.parse(rawV1) as Partial<Record<Difficulty, DifficultyRecord>>;
      const migrated: RecordMap = {};
      (['easy', 'normal', 'hard'] as Difficulty[]).forEach((d) => {
        if (legacy[d]) {
          migrated[recordKey('iconic-heart', d)] = legacy[d]!;
        }
      });
      localStorage.setItem(RECORDS_KEY, JSON.stringify(migrated));
      return migrated;
    }
    return {};
  } catch {
    return {};
  }
}

export function saveRecordIfBest(
  songId: string,
  difficulty: Difficulty,
  result: {
    score: number;
    accuracy: number;
    maxCombo: number;
    rank: RankGrade;
    fullCombo: boolean;
  }
): { records: RecordMap; isNewBest: boolean } {
  const records = loadRecords();
  const key = recordKey(songId, difficulty);
  const prev = records[key];
  const isNewBest = !prev || result.score > prev.bestScore;

  records[key] = {
    bestScore: prev ? Math.max(prev.bestScore, result.score) : result.score,
    bestAccuracy: prev ? Math.max(prev.bestAccuracy, result.accuracy) : result.accuracy,
    bestCombo: prev ? Math.max(prev.bestCombo, result.maxCombo) : result.maxCombo,
    bestRank:
      prev && RANK_ORDER[prev.bestRank] > RANK_ORDER[result.rank]
        ? prev.bestRank
        : result.rank,
    fullCombo: Boolean(prev?.fullCombo || result.fullCombo),
    plays: (prev?.plays ?? 0) + 1,
  };

  try {
    localStorage.setItem(RECORDS_KEY, JSON.stringify(records));
  } catch {
    // Ignore storage errors
  }

  return { records, isNewBest };
}

export function clearRecords(): void {
  try {
    localStorage.removeItem(RECORDS_KEY);
    localStorage.removeItem('h2h_playlist_records_v2');
    localStorage.removeItem(LEGACY_RECORDS_KEY);
  } catch {
    // Ignore
  }
}

export function computeRank(accuracy: number, miss: number): RankGrade {
  if (accuracy >= 96.5 && miss === 0) return 'S+';
  if (accuracy >= 92) return 'S';
  if (accuracy >= 83) return 'A';
  if (accuracy >= 70) return 'B';
  return 'C';
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}
