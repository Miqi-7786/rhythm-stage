import { memo } from 'react';
import { Home, Pause, Play, RotateCcw, SlidersHorizontal, Sparkles } from 'lucide-react';
import { DIFFICULTY_META } from '../game/chartGenerator';
import type { Difficulty, GameStats, RankGrade, SongTrack } from '../game/types';

interface ActiveHudProps {
  song: SongTrack;
  difficulty: Difficulty;
  stats: GameStats;
  onPause: () => void;
}

const RANK_NODES: { label: string; threshold: number }[] = [
  { label: 'B', threshold: 20 },
  { label: 'A', threshold: 40 },
  { label: 'S', threshold: 62 },
  { label: 'S+', threshold: 84 },
];

export const ActiveHud = memo(function ActiveHud({ song, difficulty, stats, onPause }: ActiveHudProps) {
  const rankLetter: RankGrade =
    stats.accuracy >= 96.5 && stats.miss === 0
      ? 'S+'
      : stats.accuracy >= 92
        ? 'S'
        : stats.accuracy >= 83
          ? 'A'
          : stats.accuracy >= 70
            ? 'B'
            : 'C';

  // Visual score progress gauge mimicking Rhythm Hive's top-left rank meter
  const maxExpectedScore = Math.max(10000, stats.totalNotes * 680);
  const scorePct = Math.min(100, (stats.score / maxExpectedScore) * 100);

  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-20 flex flex-col">
      {/* Hairline song progress */}
      <div className="h-1 w-full bg-sky-100/10 overflow-hidden">
        <div
          className="h-full w-full origin-left bg-gradient-to-r from-sky-400 via-white to-indigo-300 will-change-transform"
          style={{ transform: `scaleX(${stats.progress.toFixed(4)})` }}
        />
      </div>

      <div className="flex items-start justify-between gap-4 px-4 py-3 sm:px-6">
        {/* Top-Left Rhythm Hive–Inspired Rank & Score Gauge */}
        <div className="flex items-start gap-2.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-sky-200/45 bg-[#071630]/80 shadow-[0_0_20px_rgba(56,189,248,0.35)]">
            <span className="font-display text-2xl font-extrabold leading-none holo-title-gradient">
              {rankLetter}
            </span>
          </div>

          <div className="flex flex-col gap-1">
            {/* Milestone dots + progress bar */}
            <div className="relative flex w-40 sm:w-52 items-center justify-between">
              <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-1.5 rounded-full bg-sky-100/15 overflow-hidden">
                <div
                  className="h-full w-full origin-left rounded-full bg-gradient-to-r from-sky-400 via-cyan-200 to-indigo-300 will-change-transform transition-transform duration-150 ease-out"
                  style={{ transform: `scaleX(${(scorePct / 100).toFixed(4)})` }}
                />
              </div>
              {RANK_NODES.map((node) => {
                const reached = scorePct >= node.threshold;
                return (
                  <span
                    key={node.label}
                    className={`relative z-10 flex h-4 w-4 items-center justify-center rounded-full border text-[8px] font-bold transition-colors ${
                      reached
                        ? 'border-white bg-sky-300 text-[#061024]'
                        : 'border-sky-200/30 bg-[#071630] text-sky-200/60'
                    }`}
                  >
                    {node.label}
                  </span>
                );
              })}
            </div>

            {/* Life Aura slim bar */}
            <div className="h-1.5 w-40 sm:w-52 overflow-hidden rounded-full bg-sky-100/15">
              <div
                className={`h-full w-full origin-left rounded-full will-change-transform transition-transform duration-150 ease-out ${
                  stats.fever
                    ? 'bg-gradient-to-r from-sky-300 via-white to-pink-300'
                    : 'bg-gradient-to-r from-cyan-300 to-sky-100'
                }`}
                style={{ transform: `scaleX(${(Math.max(0, Math.min(100, stats.life)) / 100).toFixed(4)})` }}
              />
            </div>

            <div className="flex items-center gap-2 text-[11px] font-mono font-bold text-white tabular-nums">
              <span>{stats.score.toLocaleString('id-ID')}</span>
              <span className="text-sky-200/60">·</span>
              <span className="text-sky-200">{stats.accuracy.toFixed(1)}%</span>
              {stats.fever && (
                <span className="flex items-center gap-0.5 text-[10px] font-sans font-bold text-pink-200">
                  <Sparkles className="h-3 w-3" /> FEVER
                </span>
              )}
            </div>

            <div className="text-[10px] font-medium text-sky-100/65">
              {song.title} · {DIFFICULTY_META[difficulty].label} · {stats.sectionLabel}
            </div>
          </div>
        </div>

        {/* Center subtle lyric flash */}
        {stats.currentLyric && (
          <div className="hidden lg:flex max-w-sm items-center justify-center rounded-full px-3 py-1 text-center text-xs font-medium text-sky-50/90 drop-shadow-[0_2px_10px_rgba(3,8,22,0.95)]">
            {stats.currentLyric}
          </div>
        )}

        {/* Top-Right Clean Circular Pause Button (matching reference silhouette) */}
        <button
          type="button"
          onClick={onPause}
          aria-label="Jeda permainan"
          className="pointer-events-auto flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 border-white/85 bg-[#0a1c3d]/75 text-white shadow-[0_0_20px_rgba(56,189,248,0.4)] transition hover:scale-105 hover:bg-sky-300 hover:text-[#061024] cursor-pointer"
        >
          <Pause className="h-4.5 w-4.5" />
        </button>
      </div>
    </div>
  );
});

export function CountdownOverlay({ value }: { value: number }) {
  return (
    <div className="pointer-events-none fixed inset-0 z-30 flex items-center justify-center">
      <div key={value} className="flex flex-col items-center animate-countdown-pop">
        <span className="font-mono text-7xl sm:text-8xl font-extrabold text-white drop-shadow-[0_0_32px_rgba(56,189,248,0.95)]">
          {value}
        </span>
        <span className="mt-2 font-display text-xs font-semibold tracking-widest text-sky-200">
          SIAP · D F J K
        </span>
      </div>
    </div>
  );
}

interface PauseModalProps {
  song: SongTrack;
  onResume: () => void;
  onRestart: () => void;
  onOpenSettings: () => void;
  onExit: () => void;
}

export function PauseModal({
  song,
  onResume,
  onRestart,
  onOpenSettings,
  onExit,
}: PauseModalProps) {
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#030916]/65 p-4 backdrop-blur-md animate-panel-in"
      role="dialog"
      aria-modal="true"
      aria-label="Permainan dijeda"
    >
      <div className="holo-glass flex w-full max-w-sm flex-col items-center rounded-2xl p-6 text-center">
        <h2 className="font-display text-2xl font-bold text-white">Permainan Dijeda</h2>
        <p className="mt-1 text-xs text-sky-100/70">
          {song.artist} · {song.title}
        </p>

        <div className="mt-6 flex w-full flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-200 via-white to-indigo-200 px-4 py-3 text-sm font-bold text-[#061024] shadow-[0_0_24px_rgba(56,189,248,0.45)] transition hover:brightness-105 cursor-pointer"
          >
            <Play className="h-4 w-4 fill-[#061024]" /> Lanjutkan
          </button>

          <button
            type="button"
            onClick={onRestart}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-sky-200/25 bg-white/5 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/15 cursor-pointer"
          >
            <RotateCcw className="h-4 w-4 text-sky-300" /> Ulangi Lagu
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-sky-200/25 bg-white/5 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/15 cursor-pointer"
          >
            <SlidersHorizontal className="h-4 w-4 text-sky-300" /> Pengaturan
          </button>

          <button
            type="button"
            onClick={onExit}
            className="flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold text-sky-200/80 transition hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <Home className="h-3.5 w-3.5" /> Kembali ke Menu
          </button>
        </div>
      </div>
    </div>
  );
}

interface SummaryModalProps {
  song: SongTrack;
  difficulty: Difficulty;
  stats: GameStats;
  rank: RankGrade;
  isNewBest: boolean;
  fullCombo: boolean;
  onPlayAgain: () => void;
  onChooseDifficulty: () => void;
}

export function SummaryModal({
  song,
  difficulty,
  stats,
  rank,
  isNewBest,
  fullCombo,
  onPlayAgain,
  onChooseDifficulty,
}: SummaryModalProps) {
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#030916]/65 p-4 backdrop-blur-md animate-panel-in"
      role="dialog"
      aria-modal="true"
      aria-label="Hasil akhir permainan"
    >
      <div className="holo-glass flex w-full max-w-lg flex-col rounded-2xl p-6 sm:p-8 text-center">
        <p className="text-xs font-semibold tracking-wide text-sky-200/85">
          {song.artist} · {song.title} · {DIFFICULTY_META[difficulty].label}
        </p>

        <div className="mt-4 flex flex-col items-center">
          <div className="font-display text-7xl font-extrabold leading-none holo-title-gradient drop-shadow-[0_0_28px_rgba(56,189,248,0.65)]">
            {rank}
          </div>

          <div className="mt-2 flex items-center gap-3 text-xs font-semibold">
            {fullCombo && <span className="text-pink-200">Full Combo</span>}
            {isNewBest && <span className="text-sky-200">Rekor Baru</span>}
          </div>
        </div>

        <div className="mt-6 grid grid-cols-3 gap-3 border-y border-sky-200/15 py-4">
          <div>
            <div className="text-[11px] text-sky-100/65">Skor Akhir</div>
            <div className="mt-0.5 font-mono text-lg sm:text-xl font-bold text-white tabular-nums">
              {stats.score.toLocaleString('id-ID')}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-sky-100/65">Akurasi</div>
            <div className="mt-0.5 font-mono text-lg sm:text-xl font-bold text-sky-200 tabular-nums">
              {stats.accuracy.toFixed(1)}%
            </div>
          </div>
          <div>
            <div className="text-[11px] text-sky-100/65">Max Combo</div>
            <div className="mt-0.5 font-mono text-lg sm:text-xl font-bold text-white tabular-nums">
              {stats.maxCombo}
            </div>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-4 gap-2 text-center">
          <BreakdownCell label="Marvelous" count={stats.perfect} color="text-white" />
          <BreakdownCell label="Excellent" count={stats.great} color="text-sky-300" />
          <BreakdownCell label="Good" count={stats.good} color="text-indigo-200" />
          <BreakdownCell label="Miss" count={stats.miss} color="text-pink-300" />
        </div>

        <div className="mt-7 flex flex-col sm:flex-row gap-2.5">
          <button
            type="button"
            onClick={onPlayAgain}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-200 via-white to-indigo-200 px-5 py-3 text-sm font-bold text-[#061024] shadow-[0_0_24px_rgba(56,189,248,0.45)] transition hover:brightness-105 cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" /> Main Lagi
          </button>
          <button
            type="button"
            onClick={onChooseDifficulty}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-sky-200/25 bg-white/5 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/15 cursor-pointer"
          >
            <Home className="h-4 w-4 text-sky-300" /> Pilih Lagu
          </button>
        </div>
      </div>
    </div>
  );
}

function BreakdownCell({
  label,
  count,
  color,
}: {
  label: string;
  count: number;
  color: string;
}) {
  return (
    <div className="rounded-lg border border-sky-200/12 bg-white/[0.04] py-2">
      <div className={`text-[11px] font-semibold ${color}`}>{label}</div>
      <div className="font-mono text-base font-bold text-white tabular-nums">{count}</div>
    </div>
  );
}
