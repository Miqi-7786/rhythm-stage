import { useEffect, useRef, useState } from 'react';
import { Minus, Plus, RotateCcw, SlidersHorizontal, Volume2, X } from 'lucide-react';
import { RhythmAudioEngine } from '../game/audioEngine';
import { getBeatMs } from '../game/songData';
import type { SongTrack, UserSettings } from '../game/types';

interface SettingsModalProps {
  open: boolean;
  song: SongTrack;
  settings: UserSettings;
  audioEngine: RhythmAudioEngine;
  onChange: (next: UserSettings) => void;
  onResetRecords: () => void;
  onClose: () => void;
}

export function SettingsModal({
  open,
  song,
  settings,
  audioEngine,
  onChange,
  onResetRecords,
  onClose,
}: SettingsModalProps) {
  const beatMs = getBeatMs(song);
  const [confirmReset, setConfirmReset] = useState(false);

  // Live Tap-Sync Audio Calibration state
  const [calibrating, setCalibrating] = useState(false);
  const [beatFlash, setBeatFlash] = useState(false);
  const [tapDeltas, setTapDeltas] = useState<number[]>([]);
  const lastBeatAtRef = useRef<number>(0);
  const beatCountRef = useRef<number>(0);
  const intervalRef = useRef<number | null>(null);

  // Live Note-Speed Preview animation
  const previewDotRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) {
      stopCalibration();
      setConfirmReset(false);
      return;
    }

    let raf = 0;
    const animatePreview = (ts: number) => {
      raf = requestAnimationFrame(animatePreview);
      if (!previewDotRef.current) return;
      const travelMs = Math.max(320, Math.min(1450, 1780 / (0.85 + settings.noteSpeed * 0.58)));
      const p = (ts % travelMs) / travelMs;
      previewDotRef.current.style.transform = `translate3d(${p * 100}%, -50%, 0)`;
    };
    raf = requestAnimationFrame(animatePreview);
    return () => cancelAnimationFrame(raf);
  }, [open, settings.noteSpeed]);

  useEffect(() => {
    return () => stopCalibration();
  }, []);

  const stopCalibration = () => {
    if (intervalRef.current !== null) {
      window.clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    setCalibrating(false);
    setBeatFlash(false);
  };

  const toggleCalibration = () => {
    if (calibrating) {
      stopCalibration();
      return;
    }
    audioEngine.ensureContext();
    setTapDeltas([]);
    beatCountRef.current = 0;
    setCalibrating(true);

    const tick = () => {
      const now = performance.now();
      lastBeatAtRef.current = now;
      const isAccent = beatCountRef.current % 4 === 0;
      beatCountRef.current += 1;
      audioEngine.playMetronomeClick(isAccent);
      setBeatFlash(true);
      window.setTimeout(() => setBeatFlash(false), 110);
    };

    tick();
    intervalRef.current = window.setInterval(tick, beatMs);
  };

  const recordTap = () => {
    if (!calibrating || lastBeatAtRef.current === 0) return;
    const now = performance.now();
    // Distance to nearest beat tick (either the one that just played or the next one)
    const sinceLast = now - lastBeatAtRef.current;
    const toNext = beatMs - sinceLast;
    const rawDelta = sinceLast <= toNext ? sinceLast : -toNext;
    const clamped = Math.max(-200, Math.min(200, Math.round(rawDelta)));

    setTapDeltas((prev) => {
      const next = [...prev.slice(-7), clamped];
      return next;
    });
  };

  useEffect(() => {
    if (!calibrating) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault();
        recordTap();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [calibrating]);

  if (!open) return null;

  const avgDelta =
    tapDeltas.length > 0
      ? Math.round(tapDeltas.reduce((a, b) => a + b, 0) / tapDeltas.length)
      : null;

  const update = <K extends keyof UserSettings>(key: K, value: UserSettings[K]) => {
    onChange({ ...settings, [key]: value });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#030916]/75 p-4 backdrop-blur-md animate-panel-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-title"
    >
      <div className="holo-glass relative flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-sky-200/15 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <SlidersHorizontal className="h-5 w-5 text-sky-300" />
            <h2
              id="settings-title"
              className="font-display text-xl font-bold tracking-tight text-white"
            >
              Pengaturan Panggung
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              stopCalibration();
              onClose();
            }}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-sky-200/20 bg-white/5 text-sky-100 transition hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300 cursor-pointer"
            aria-label="Tutup pengaturan"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="holo-scroll overflow-y-auto px-6 py-5 space-y-6">
          {/* Note Speed Section */}
          <section className="space-y-3">
            <div className="flex items-baseline justify-between gap-4">
              <div>
                <h3 className="text-sm font-semibold text-white">Kecepatan Jatuh Not</h3>
                <p className="text-xs text-sky-100/65">
                  Atur seberapa cepat not meluncur ke garis ketukan.
                </p>
              </div>
              <span className="font-mono text-base font-bold text-sky-200 tabular-nums whitespace-nowrap">
                {settings.noteSpeed.toFixed(1)}x
              </span>
            </div>

            <input
              type="range"
              min={1.0}
              max={5.0}
              step={0.1}
              value={settings.noteSpeed}
              onChange={(e) => update('noteSpeed', parseFloat(e.target.value))}
              className="holo-slider w-full"
              aria-label="Kecepatan jatuh not"
            />

            {/* Live Horizontal Speed Preview */}
            <div className="relative h-8 w-full overflow-hidden rounded-lg border border-sky-200/15 bg-[#061229]/80 px-3">
              <div className="absolute inset-y-1 right-6 w-0.5 bg-sky-300/80 shadow-[0_0_8px_#38bdf8]" />
              <div className="relative h-full w-[calc(100%-24px)]">
                <div
                  ref={previewDotRef}
                  className="absolute left-0 top-1/2 h-3.5 w-8 -ml-4 rounded-full bg-gradient-to-r from-sky-400 via-white to-cyan-300 shadow-[0_0_12px_rgba(56,189,248,0.85)] will-change-transform"
                />
              </div>
            </div>
          </section>

          <hr className="border-sky-200/10" />

          {/* Audio Offset Calibration */}
          <section className="space-y-3">
            <div className="flex items-baseline justify-between gap-4">
              <div>
                <h3 className="text-sm font-semibold text-white">Kalibrasi Offset Audio</h3>
                <p className="text-xs text-sky-100/65">
                  Geser positif (+) jika audio terasa terlambat, negatif (−) jika terlalu cepat.
                </p>
              </div>
              <span className="font-mono text-base font-bold text-sky-200 tabular-nums whitespace-nowrap">
                {settings.audioOffsetMs > 0 ? `+${settings.audioOffsetMs}` : settings.audioOffsetMs} ms
              </span>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => update('audioOffsetMs', Math.max(-200, settings.audioOffsetMs - 5))}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-sky-200/20 bg-white/5 text-sky-100 transition hover:bg-white/15 cursor-pointer"
                aria-label="Kurangi offset 5 ms"
              >
                <Minus className="h-4 w-4" />
              </button>
              <input
                type="range"
                min={-200}
                max={200}
                step={5}
                value={settings.audioOffsetMs}
                onChange={(e) => update('audioOffsetMs', parseInt(e.target.value, 10))}
                className="holo-slider w-full"
                aria-label="Kalibrasi offset audio dalam milidetik"
              />
              <button
                type="button"
                onClick={() => update('audioOffsetMs', Math.min(200, settings.audioOffsetMs + 5))}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-sky-200/20 bg-white/5 text-sky-100 transition hover:bg-white/15 cursor-pointer"
                aria-label="Tambah offset 5 ms"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>

            {/* Interactive Tap-Sync Metronome Tool */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-sky-200/15 bg-[#061229]/65 px-4 py-3">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`h-3.5 w-3.5 shrink-0 rounded-full border transition-all duration-100 ${
                    beatFlash
                      ? 'scale-125 border-white bg-sky-300 shadow-[0_0_16px_#38bdf8]'
                      : 'border-sky-300/50 bg-sky-400/15'
                  }`}
                />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-white">
                    Uji Ketukan ({song.bpm} BPM)
                  </p>
                  <p className="text-[11px] text-sky-100/65 tabular-nums truncate">
                    {avgDelta !== null
                      ? `Rata-rata selisih: ${avgDelta > 0 ? `+${avgDelta}` : avgDelta} ms (${tapDeltas.length} ketukan)`
                      : 'Tekan tombol Ketuk atau Spasi mengikuti suara klik.'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={toggleCalibration}
                  className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                    calibrating
                      ? 'border border-rose-300/40 bg-rose-400/15 text-rose-100 hover:bg-rose-400/25'
                      : 'border border-sky-300/35 bg-sky-400/15 text-sky-100 hover:bg-sky-400/25'
                  }`}
                >
                  {calibrating ? 'Berhenti' : 'Mulai Metronom'}
                </button>
                {calibrating && (
                  <button
                    type="button"
                    onClick={recordTap}
                    className="rounded-lg bg-sky-300 px-3.5 py-2 text-xs font-bold text-[#061024] transition hover:bg-white active:scale-95 cursor-pointer whitespace-nowrap"
                  >
                    Ketuk
                  </button>
                )}
                {avgDelta !== null && (
                  <button
                    type="button"
                    onClick={() => {
                      update('audioOffsetMs', Math.max(-200, Math.min(200, avgDelta)));
                      stopCalibration();
                    }}
                    className="rounded-lg bg-white px-3.5 py-2 text-xs font-bold text-[#061024] transition hover:bg-sky-100 cursor-pointer whitespace-nowrap"
                  >
                    Terapkan
                  </button>
                )}
              </div>
            </div>
          </section>

          <hr className="border-sky-200/10" />

          {/* Audio Levels */}
          <section className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 font-semibold text-white">
                  <Volume2 className="h-3.5 w-3.5 text-sky-300" /> Volume Musik
                </span>
                <span className="font-mono text-sky-200 tabular-nums">
                  {Math.round(settings.musicVolume * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.musicVolume}
                onChange={(e) => update('musicVolume', parseFloat(e.target.value))}
                className="holo-slider w-full"
                aria-label="Volume musik"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-white">Volume Efek Hit</span>
                <span className="font-mono text-sky-200 tabular-nums">
                  {Math.round(settings.sfxVolume * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.sfxVolume}
                onChange={(e) => update('sfxVolume', parseFloat(e.target.value))}
                className="holo-slider w-full"
                aria-label="Volume efek suara ketukan"
              />
            </div>
          </section>

          {/* Visuals */}
          <section className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-white">Redup Latar Foto</span>
                <span className="font-mono text-sky-200 tabular-nums">
                  {Math.round(settings.bgDimOpacity * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0.25}
                max={0.85}
                step={0.05}
                value={settings.bgDimOpacity}
                onChange={(e) => update('bgDimOpacity', parseFloat(e.target.value))}
                className="holo-slider w-full"
                aria-label="Kecerahan redup latar"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-white">Intensitas Neon</span>
                <span className="font-mono text-sky-200 tabular-nums">
                  {Math.round(settings.neonIntensity * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0.35}
                max={1.25}
                step={0.05}
                value={settings.neonIntensity}
                onChange={(e) => update('neonIntensity', parseFloat(e.target.value))}
                className="holo-slider w-full"
                aria-label="Intensitas cahaya neon"
              />
            </div>
          </section>

          {/* Toggles */}
          <section className="grid gap-2.5 sm:grid-cols-3">
            <ToggleTile
              label="Slideshow Foto"
              desc="Ganti otomatis tiap bagian"
              checked={settings.slideshowEnabled}
              onToggle={() => update('slideshowEnabled', !settings.slideshowEnabled)}
            />
            <ToggleTile
              label="Hint Tombol"
              desc="Tampilkan D F J K"
              checked={settings.showKeyHints}
              onToggle={() => update('showKeyHints', !settings.showKeyHints)}
            />
            <ToggleTile
              label="Efek Ringan"
              desc="Kurangi getaran & glow"
              checked={settings.reducedEffects}
              onToggle={() => update('reducedEffects', !settings.reducedEffects)}
            />
          </section>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-sky-200/15 px-6 py-3.5">
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium text-sky-200/75 transition hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Hapus Skor Lokal
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <span className="text-xs text-rose-200">Yakin hapus semua rekor?</span>
              <button
                type="button"
                onClick={() => {
                  onResetRecords();
                  setConfirmReset(false);
                }}
                className="rounded-lg bg-rose-400 px-3 py-1.5 text-xs font-bold text-[#061024] hover:bg-rose-300 cursor-pointer"
              >
                Ya, Hapus
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="rounded-lg px-2.5 py-1.5 text-xs text-sky-100/80 hover:bg-white/10 cursor-pointer"
              >
                Batal
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              stopCalibration();
              onClose();
            }}
            className="rounded-lg bg-gradient-to-r from-sky-300 via-white to-indigo-200 px-5 py-2 text-xs font-bold text-[#061024] shadow-[0_0_20px_rgba(56,189,248,0.4)] transition hover:brightness-105 cursor-pointer"
          >
            Selesai
          </button>
        </div>
      </div>
    </div>
  );
}

interface ToggleTileProps {
  label: string;
  desc: string;
  checked: boolean;
  onToggle: () => void;
}

function ToggleTile({ label, desc, checked, onToggle }: ToggleTileProps) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={checked}
      className={`flex flex-col items-start rounded-xl border px-3.5 py-2.5 text-left transition cursor-pointer ${
        checked
          ? 'border-sky-300/55 bg-sky-400/15 text-white'
          : 'border-sky-200/15 bg-white/[0.03] text-sky-100/70 hover:bg-white/[0.07]'
      }`}
    >
      <div className="flex w-full items-center justify-between gap-2">
        <span className="text-xs font-semibold truncate">{label}</span>
        <span
          className={`h-2 w-2 rounded-full transition ${
            checked ? 'bg-sky-300 shadow-[0_0_8px_#38bdf8]' : 'bg-sky-100/25'
          }`}
        />
      </div>
      <span className="mt-0.5 text-[11px] opacity-75 truncate w-full">{desc}</span>
    </button>
  );
}
