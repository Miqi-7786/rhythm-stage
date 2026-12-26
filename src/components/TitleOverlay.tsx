import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Heart,
  ListMusic,
  Music2,
  Play,
  SlidersHorizontal,
  Sparkles,
  Star,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { DIFFICULTY_META, getChartNoteCount } from '../game/chartGenerator';
import {
  formatDuration,
  getPhotoById,
  getPhotosForAlbum,
  PHOTO_ASSETS,
  SONG_ARTIST,
} from '../game/songData';
import { recordKey, type RecordMap } from '../game/storage';
import { ALBUM_META, type Difficulty, type MenuPage, type SongTrack, type UserSettings } from '../game/types';

interface TitleOverlayProps {
  page: MenuPage;
  songs: SongTrack[];
  selectedSong: SongTrack;
  difficulty: Difficulty;
  records: RecordMap;
  settings: UserSettings;
  isLoading: boolean;
  loadError: string | null;
  previewEnabled: boolean;
  previewPlaying: boolean;
  autoplayBlocked: boolean;
  onNavigatePage: (page: MenuPage) => void;
  onSelectSong: (song: SongTrack) => void;
  onStepSong: (dir: -1 | 1) => void;
  onTogglePreview: () => void;
  onUnlockAudio: () => void;
  onReplayGreeting: () => void;
  onSelectDifficulty: (d: Difficulty) => void;
  onStart: () => void;
  onOpenSettings: () => void;
  onSelectPhoto: (photoId: string) => void;
  onToggleSlideshow: () => void;
}

const DIFFICULTIES: Difficulty[] = ['easy', 'normal', 'hard'];
const RANK_ORDER: Record<string, number> = { 'S+': 5, S: 4, A: 3, B: 2, C: 1 };

function EqualizerBars({ size = 'sm' }: { size?: 'sm' | 'md' }) {
  const barCls = size === 'md' ? 'w-1' : 'w-0.5';
  return (
    <div
      className={`flex items-end ${size === 'md' ? 'gap-1 h-4' : 'gap-0.5 h-3.5'}`}
      aria-hidden="true"
    >
      <span className={`${barCls} h-2 rounded-full bg-sky-200 animate-pulse`} />
      <span className={`${barCls} h-full rounded-full bg-white animate-pulse [animation-delay:140ms]`} />
      <span className={`${barCls} h-2.5 rounded-full bg-sky-300 animate-pulse [animation-delay:280ms]`} />
      <span className={`${barCls} h-1.5 rounded-full bg-indigo-200 animate-pulse [animation-delay:90ms]`} />
    </div>
  );
}

function getBestSongRecord(records: RecordMap, songId: string) {
  let best = null as (typeof records)[string] | null;
  for (const d of DIFFICULTIES) {
    const rec = records[recordKey(songId, d)];
    if (!rec) continue;
    if (
      !best ||
      rec.bestScore > best.bestScore ||
      (RANK_ORDER[rec.bestRank] ?? 0) > (RANK_ORDER[best.bestRank] ?? 0)
    ) {
      best = rec;
    }
  }
  return best;
}

export function TitleOverlay({
  page,
  songs,
  selectedSong,
  difficulty,
  records,
  settings,
  isLoading,
  loadError,
  previewEnabled,
  previewPlaying,
  autoplayBlocked,
  onNavigatePage,
  onSelectSong,
  onStepSong,
  onTogglePreview,
  onUnlockAudio,
  onReplayGreeting,
  onSelectDifficulty,
  onStart,
  onOpenSettings,
  onSelectPhoto,
  onToggleSlideshow,
}: TitleOverlayProps) {
  const [galleryScope, setGalleryScope] = useState<'album' | 'all'>('album');

  const noteCounts = useMemo(
    () => ({
      easy: getChartNoteCount(selectedSong, 'easy'),
      normal: getChartNoteCount(selectedSong, 'normal'),
      hard: getChartNoteCount(selectedSong, 'hard'),
    }),
    [selectedSong]
  );

  const albumPhotos = useMemo(() => getPhotosForAlbum(selectedSong.album).all, [selectedSong.album]);
  const displayedGallery = galleryScope === 'album' ? albumPhotos : PHOTO_ASSETS;

  const selectedMeta = DIFFICULTY_META[difficulty];
  const selectedCover = getPhotoById(selectedSong.coverPhotoId);

  const renderAudioControls = () => (
    <div className="flex items-center gap-2 shrink-0">
      <button
        type="button"
        onClick={autoplayBlocked ? onUnlockAudio : onTogglePreview}
        title={previewEnabled ? 'Bisukan preview lagu' : 'Aktifkan preview lagu'}
        className="flex items-center gap-1.5 rounded-lg border border-sky-200/25 bg-[#07152e]/70 px-3 py-2 text-xs font-semibold text-sky-50 backdrop-blur-md transition hover:border-sky-200/55 hover:bg-sky-400/15 cursor-pointer whitespace-nowrap"
      >
        {previewEnabled && !autoplayBlocked ? (
          <Volume2 className="h-3.5 w-3.5 text-sky-300" />
        ) : (
          <VolumeX className="h-3.5 w-3.5 text-sky-200/60" />
        )}
        <span className="hidden sm:inline">
          {autoplayBlocked ? 'Putar Audio' : previewEnabled ? 'Preview Aktif' : 'Bisu'}
        </span>
      </button>

      <button
        type="button"
        onClick={onOpenSettings}
        className="flex items-center gap-2 rounded-lg border border-sky-200/25 bg-[#07152e]/70 px-3 py-2 text-xs font-semibold text-sky-50 backdrop-blur-md transition hover:border-sky-200/55 hover:bg-sky-400/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300 cursor-pointer whitespace-nowrap"
      >
        <SlidersHorizontal className="h-3.5 w-3.5 text-sky-300" />
        <span className="hidden sm:inline">Pengaturan</span>
      </button>
    </div>
  );

  // ============================
  // PAGE 1: LOBBY (no playlist!)
  // ============================
  if (page === 'LOBBY') {
    return (
      <div className="relative z-10 flex h-full w-full flex-col overflow-hidden px-4 py-4 sm:px-8 sm:py-5 lg:px-10 animate-panel-in">
        {/* Top Bar */}
        <header className="flex shrink-0 items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
            <Heart className="h-5 w-5 fill-sky-300 text-sky-200 drop-shadow-[0_0_10px_rgba(56,189,248,0.85)]" />
            <span className="font-display text-base sm:text-lg font-bold tracking-tight text-white">
              {SONG_ARTIST}
            </span>
            <span className="hidden sm:inline text-xs font-medium text-sky-200/70">
              · Rhythm Stage
            </span>
          </div>
          {renderAudioControls()}
        </header>

        {/* Centered Lobby Hero */}
        <main className="min-h-0 flex-1 overflow-y-auto holo-scroll flex flex-col items-center justify-center text-center py-6">
          <div className="flex h-16 w-16 sm:h-20 sm:w-20 items-center justify-center rounded-2xl border border-sky-200/45 bg-gradient-to-br from-sky-300/30 via-white/10 to-indigo-400/25 shadow-[0_0_38px_rgba(56,189,248,0.42)] backdrop-blur-md">
            <Heart className="h-8 w-8 sm:h-10 sm:w-10 fill-white text-sky-100 drop-shadow-[0_0_16px_rgba(125,211,252,0.95)]" />
          </div>

          <p className="mt-4 text-[11px] sm:text-xs font-semibold uppercase tracking-[0.26em] text-sky-200/85">
            “2, 3, Hearts2Hearts!”
          </p>

          <h1 className="mt-1.5 font-display text-[clamp(2.4rem,6.6vw,4.8rem)] font-extrabold leading-[1.02] tracking-tight holo-title-gradient animate-holo-shimmer drop-shadow-[0_8px_32px_rgba(56,189,248,0.42)]">
            Rhythm Stage
          </h1>

          <p className="mt-2.5 text-xs sm:text-sm font-medium text-sky-100/80 tracking-wide">
            {songs.length} Lagu · 4 Jalur · D F J K / Sentuh
          </p>

          {/* Primary Unobstructed Lobby CTAs */}
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => onNavigatePage('SONG_SELECT')}
              className="flex items-center gap-2.5 rounded-2xl bg-gradient-to-r from-sky-200 via-white to-indigo-200 px-9 py-3.5 font-display text-base sm:text-lg font-bold text-[#061024] shadow-[0_0_36px_rgba(56,189,248,0.58)] transition-all duration-150 hover:scale-[1.04] hover:shadow-[0_0_48px_rgba(125,211,252,0.82)] active:scale-[0.98] cursor-pointer whitespace-nowrap"
            >
              <ListMusic className="h-5 w-5" />
              Pilih Lagu
              <ArrowRight className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={onReplayGreeting}
              className="flex items-center gap-2 rounded-2xl border border-sky-200/35 bg-[#07152e]/70 px-5 py-3.5 text-xs sm:text-sm font-semibold text-sky-50 backdrop-blur-md transition hover:border-sky-200/70 hover:bg-sky-400/20 cursor-pointer whitespace-nowrap"
            >
              <Sparkles className="h-4 w-4 text-sky-300" />
              Putar Sapaan
            </button>
          </div>

          {autoplayBlocked && (
            <button
              type="button"
              onClick={onUnlockAudio}
              className="mt-4 inline-flex items-center gap-2 rounded-xl border border-sky-300/40 bg-sky-400/15 px-4 py-1.5 text-xs font-medium text-sky-100 backdrop-blur-md transition hover:bg-sky-400/25 cursor-pointer"
            >
              <Volume2 className="h-3.5 w-3.5 text-sky-200" />
              Ketuk di sini untuk memutar sapaan & preview lagu
            </button>
          )}

          {/* Subtle Auto-Cycling Now Previewing Ticker (NO playlist!) */}
          <div className="mt-8 flex w-full max-w-md items-center gap-3 rounded-2xl border border-sky-200/25 bg-[#06132b]/70 px-3 py-2.5 backdrop-blur-lg shadow-[0_10px_28px_rgba(3,8,22,0.5)]">
            <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-xl border border-sky-200/40 bg-[#091834]">
              <img
                src={selectedCover.src}
                alt={selectedSong.title}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover object-top"
              />
              {previewPlaying && previewEnabled && (
                <div className="absolute inset-0 flex items-center justify-center bg-[#040d1e]/45">
                  <EqualizerBars size="sm" />
                </div>
              )}
            </div>

            <div className="min-w-0 flex-1 text-left">
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-sky-200/75">
                {previewEnabled && previewPlaying
                  ? 'Sedang Memutar Preview'
                  : previewEnabled
                    ? 'Preview Lagu Siap'
                    : 'Preview Dijeda'}
              </p>
              <p className="truncate font-display text-sm font-bold text-white">
                {selectedSong.title}
              </p>
              <p className="truncate text-[10px] font-medium text-sky-200/75">
                {selectedSong.albumLabel}
              </p>
              <p className="font-mono text-[10px] text-sky-100/65 tabular-nums">
                {selectedSong.bpm} BPM · {formatDuration(selectedSong.durationMs)}
              </p>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => onStepSong(-1)}
                aria-label="Preview lagu sebelumnya"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-sky-200/20 bg-[#0a1d3d]/70 text-sky-100 transition hover:border-sky-200/60 hover:bg-sky-400/20 cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => onStepSong(1)}
                aria-label="Preview lagu berikutnya"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-sky-200/20 bg-[#0a1d3d]/70 text-sky-100 transition hover:border-sky-200/60 hover:bg-sky-400/20 cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </main>

        {/* Bottom Compact Album-Matched Hearts2Hearts Photo Strip */}
        <footer className="flex shrink-0 flex-col items-center gap-1.5 pt-2">
          <div className="flex w-full max-w-5xl items-center justify-between gap-3 px-1 text-[11px] text-sky-100/75">
            <div className="flex items-center gap-2 min-w-0">
              <span className="truncate">
                {galleryScope === 'album'
                  ? `Foto Album ${ALBUM_META[selectedSong.album].shortLabel} (${albumPhotos.length})`
                  : `Semua Foto Hearts2Hearts (${PHOTO_ASSETS.length})`}
              </span>
              <button
                type="button"
                onClick={() => setGalleryScope((s) => (s === 'album' ? 'all' : 'album'))}
                className="shrink-0 font-semibold text-sky-300 transition hover:text-white cursor-pointer whitespace-nowrap"
              >
                {galleryScope === 'album' ? 'Lihat Semua (41)' : 'Filter Album'}
              </button>
            </div>
            <button
              type="button"
              onClick={onToggleSlideshow}
              className={`font-semibold transition cursor-pointer whitespace-nowrap shrink-0 ${
                settings.slideshowEnabled
                  ? 'text-sky-200 hover:text-white'
                  : 'text-sky-100/55 hover:text-sky-100'
              }`}
            >
              {settings.slideshowEnabled ? 'Slideshow: Aktif' : 'Slideshow: Mati'}
            </button>
          </div>

          <div className="holo-scroll flex w-full max-w-5xl items-center justify-start sm:justify-center gap-2 overflow-x-auto pb-0.5">
            {displayedGallery.map((photo) => {
              const isSelected = !settings.slideshowEnabled && settings.selectedPhotoId === photo.id;
              return (
                <button
                  key={photo.id}
                  type="button"
                  onClick={() => onSelectPhoto(photo.id)}
                  title={`${photo.subtitle} — ${photo.title}`}
                  aria-label={`Pilih latar ${photo.subtitle}`}
                  className={`relative h-10 shrink-0 overflow-hidden rounded-lg border transition-all duration-150 cursor-pointer ${
                    photo.orientation === 'landscape' ? 'w-14' : 'w-8'
                  } ${
                    isSelected
                      ? 'border-white ring-2 ring-sky-300 scale-105 opacity-100'
                      : 'border-sky-200/25 opacity-70 hover:opacity-100 hover:border-sky-200/60'
                  }`}
                >
                  <img
                    src={photo.src}
                    alt={photo.title}
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className={`h-full w-full object-cover ${
                      photo.cropBorder ? 'object-center scale-[1.15]' : 'object-top'
                    }`}
                  />
                </button>
              );
            })}
          </div>
        </footer>
      </div>
    );
  }

  // ============================
  // PAGE 2: SONG SELECT (Playlist)
  // ============================
  if (page === 'SONG_SELECT') {
    return (
      <div className="relative z-10 flex h-full w-full flex-col overflow-hidden px-4 py-4 sm:px-8 sm:py-5 lg:px-10 animate-panel-in">
        {/* Top Navigation Bar */}
        <header className="flex shrink-0 items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => onNavigatePage('LOBBY')}
            className="flex items-center gap-2 rounded-lg border border-sky-200/25 bg-[#07152e]/70 px-3 py-2 text-xs font-semibold text-sky-50 backdrop-blur-md transition hover:border-sky-200/55 hover:bg-sky-400/15 cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="h-3.5 w-3.5 text-sky-300" />
            <span>Lobby</span>
          </button>

          <div className="flex items-center gap-2 min-w-0">
            <Music2 className="h-4 w-4 text-sky-300 shrink-0" />
            <h1 className="font-display text-base sm:text-lg font-bold tracking-tight text-white truncate">
              Pilih Lagu ({songs.length})
            </h1>
          </div>

          {renderAudioControls()}
        </header>

        <p className="mt-2 shrink-0 text-center text-[11px] sm:text-xs text-sky-100/75">
          Klik lagu untuk memutar preview chorus (fade-in), lalu tekan <strong className="text-sky-100">Pilih Level</strong>
        </p>

        {/* Scrollable 11-Song Playlist Grid */}
        <main className="min-h-0 flex-1 overflow-y-auto holo-scroll py-3">
          <div className="mx-auto grid w-full max-w-6xl grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pb-2">
            {songs.map((song, idx) => {
              const isSelected = song.id === selectedSong.id;
              const cover = getPhotoById(song.coverPhotoId);
              const bestRec = getBestSongRecord(records, song.id);
              return (
                <button
                  key={song.id}
                  type="button"
                  onClick={() => onSelectSong(song)}
                  className={`group flex w-full items-center gap-3.5 rounded-2xl border p-3 text-left transition-colors duration-150 cursor-pointer ${
                    isSelected
                      ? 'border-sky-200/90 bg-gradient-to-r from-[#133b6e]/95 via-[#0f2c59]/92 to-[#0b1f44]/95 shadow-[0_0_26px_rgba(56,189,248,0.34)]'
                      : 'border-sky-200/18 bg-[#071630]/84 hover:border-sky-200/50 hover:bg-[#0c234b]/90'
                  }`}
                >
                  <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-sky-200/35 bg-[#091834]">
                    <img
                      src={cover.src}
                      alt={song.title}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className={`h-full w-full object-cover transition-transform duration-300 group-hover:scale-105 ${
                        cover.cropBorder ? 'object-center scale-[1.15]' : 'object-top'
                      }`}
                    />
                    {isSelected && previewPlaying && previewEnabled && (
                      <div className="absolute inset-0 flex items-center justify-center bg-[#040d1e]/45">
                        <EqualizerBars size="md" />
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-[10px] font-semibold text-sky-200/65 tabular-nums">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span
                        className={`truncate font-display text-sm sm:text-base font-bold ${
                          isSelected ? 'text-white' : 'text-sky-50/92'
                        }`}
                      >
                        {song.title}
                      </span>
                    </div>

                    <p className="truncate text-[11px] font-medium text-sky-200/80">
                      {song.albumLabel}
                    </p>

                    <div className="mt-1 flex items-center gap-2 text-[11px] text-sky-100/70">
                      <span className="font-mono tabular-nums">{song.bpm} BPM</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {formatDuration(song.durationMs)}
                      </span>
                    </div>
                  </div>

                  <div className="shrink-0 text-right">
                    {bestRec ? (
                      <div className="flex flex-col items-end">
                        <span className="font-display text-sm font-extrabold text-sky-200 leading-none">
                          {bestRec.bestRank}
                        </span>
                        <span className="mt-1 font-mono text-[10px] text-sky-100/70 tabular-nums">
                          {bestRec.bestScore.toLocaleString('id-ID')}
                        </span>
                      </div>
                    ) : (
                      <span
                        className={`text-[10px] font-semibold ${
                          isSelected ? 'text-sky-100' : 'text-sky-200/50'
                        }`}
                      >
                        {isSelected ? 'Dipilih' : 'Preview'}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </main>

        {/* Dedicated Sticky Bottom Action Bar (never overlaps list!) */}
        <footer className="shrink-0 pt-2">
          <div className="mx-auto flex w-full max-w-6xl flex-col sm:flex-row items-center justify-between gap-3 rounded-2xl border border-sky-200/35 bg-[#06142e]/88 px-4 py-3 backdrop-blur-xl shadow-[0_-8px_32px_rgba(3,8,22,0.55)]">
            <div className="flex w-full sm:w-auto items-center gap-3 min-w-0">
              <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-sky-200/45 bg-[#091834]">
                <img
                  src={selectedCover.src}
                  alt={selectedSong.title}
                  referrerPolicy="no-referrer"
                  className={`h-full w-full object-cover ${
                    selectedCover.cropBorder ? 'object-center scale-[1.15]' : 'object-top'
                  }`}
                />
                {previewPlaying && previewEnabled && (
                  <div className="absolute inset-0 flex items-center justify-center bg-[#040d1e]/40">
                    <EqualizerBars size="sm" />
                  </div>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-sky-200/75">
                  Lagu Dipilih
                </p>
                <p className="truncate font-display text-base font-bold text-white">
                  {selectedSong.title}
                </p>
                <p className="font-mono text-[11px] text-sky-100/70 tabular-nums">
                  {selectedSong.bpm} BPM · {formatDuration(selectedSong.durationMs)}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onNavigatePage('DIFFICULTY_SELECT')}
              className="flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-200 via-white to-indigo-200 px-8 py-3 font-display text-sm sm:text-base font-bold text-[#061024] shadow-[0_0_28px_rgba(56,189,248,0.52)] transition-all duration-150 hover:scale-[1.03] hover:shadow-[0_0_40px_rgba(125,211,252,0.75)] active:scale-[0.98] cursor-pointer whitespace-nowrap shrink-0"
            >
              Pilih Level
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </footer>
      </div>
    );
  }

  // ============================
  // PAGE 3: DIFFICULTY SELECT & PLAY
  // ============================
  return (
    <div className="relative z-10 flex h-full w-full flex-col overflow-hidden px-4 py-4 sm:px-8 sm:py-5 lg:px-10 animate-panel-in">
      {/* Top Bar */}
      <header className="flex shrink-0 items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => onNavigatePage('SONG_SELECT')}
          className="flex items-center gap-2 rounded-lg border border-sky-200/25 bg-[#07152e]/70 px-3 py-2 text-xs font-semibold text-sky-50 backdrop-blur-md transition hover:border-sky-200/55 hover:bg-sky-400/15 cursor-pointer whitespace-nowrap"
        >
          <ArrowLeft className="h-3.5 w-3.5 text-sky-300" />
          <span>Playlist</span>
        </button>

        <h1 className="font-display text-base sm:text-lg font-bold tracking-tight text-white">
          Pilih Level
        </h1>

        {renderAudioControls()}
      </header>

      {/* Focused Difficulty & Play View */}
      <main className="min-h-0 flex-1 overflow-y-auto holo-scroll flex flex-col items-center justify-center py-4">
        <div className="flex w-full max-w-2xl flex-col items-center text-center">
          {/* Selected Song Card */}
          <div className="flex w-full items-center gap-4 rounded-2xl border border-sky-200/30 bg-[#06142e]/72 p-4 backdrop-blur-lg shadow-[0_14px_38px_rgba(3,8,22,0.55)]">
            <button
              type="button"
              onClick={() => onStepSong(-1)}
              aria-label="Lagu sebelumnya"
              className="hidden sm:flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-sky-200/20 bg-[#0a1d3d]/70 text-sky-100 transition hover:border-sky-200/60 hover:bg-sky-400/20 cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            <div className="relative h-20 w-20 sm:h-24 sm:w-24 shrink-0 overflow-hidden rounded-2xl border border-sky-200/55 bg-[#091834] shadow-[0_0_24px_rgba(56,189,248,0.32)]">
              <img
                src={selectedCover.src}
                alt={selectedSong.title}
                referrerPolicy="no-referrer"
                className={`h-full w-full object-cover ${
                  selectedCover.cropBorder ? 'object-center scale-[1.15]' : 'object-top'
                }`}
              />
              {previewPlaying && previewEnabled && (
                <div className="absolute inset-x-0 bottom-0 flex items-end justify-center bg-gradient-to-t from-[#040d1e]/90 to-transparent pb-1.5 pt-4">
                  <EqualizerBars size="md" />
                </div>
              )}
            </div>

            <div className="min-w-0 flex-1 text-left">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-sky-200/80 truncate">
                {selectedSong.albumLabel} · {selectedSong.vibe}
              </p>
              <h2 className="mt-0.5 font-display text-2xl sm:text-3xl font-extrabold leading-tight holo-title-gradient animate-holo-shimmer truncate">
                {selectedSong.title}
              </h2>
              <p className="mt-1 text-xs sm:text-sm font-medium text-sky-100/80">
                <span>{selectedSong.artist}</span>
                <span className="mx-1.5 opacity-50" aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{selectedSong.bpm} BPM</span>
                <span className="mx-1.5 opacity-50" aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {formatDuration(selectedSong.durationMs)}
                </span>
              </p>
            </div>

            <button
              type="button"
              onClick={() => onStepSong(1)}
              aria-label="Lagu berikutnya"
              className="hidden sm:flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-sky-200/20 bg-[#0a1d3d]/70 text-sky-100 transition hover:border-sky-200/60 hover:bg-sky-400/20 cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          {/* 3-Column Difficulty Cards */}
          <div
            className="mt-6 grid w-full grid-cols-3 gap-3 sm:gap-4"
            role="radiogroup"
            aria-label="Pilih tingkat kesulitan"
          >
            {DIFFICULTIES.map((d) => {
              const meta = DIFFICULTY_META[d];
              const rec = records[recordKey(selectedSong.id, d)];
              const active = difficulty === d;
              return (
                <button
                  key={d}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => onSelectDifficulty(d)}
                  className={`flex flex-col items-center rounded-2xl border px-3 py-4 sm:py-5 text-center backdrop-blur-md transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300 ${
                    active
                      ? 'border-sky-200/90 bg-gradient-to-b from-sky-300/30 to-[#0b1f44]/88 shadow-[0_0_28px_rgba(56,189,248,0.4)] -translate-y-0.5'
                      : 'border-sky-200/20 bg-[#07152e]/65 hover:border-sky-200/50 hover:bg-[#0c234a]/75'
                  }`}
                >
                  <span className="font-display text-base sm:text-xl font-bold text-white">
                    {meta.label}
                  </span>

                  <div className="mt-1 flex items-center gap-0.5 text-sky-300">
                    {Array.from({ length: 3 }).map((_, idx) => {
                      const filled =
                        (d === 'easy' && idx === 0) ||
                        (d === 'normal' && idx < 2) ||
                        d === 'hard';
                      return (
                        <Star
                          key={idx}
                          className={`h-3 w-3 sm:h-3.5 sm:w-3.5 ${
                            filled ? 'fill-sky-300 text-sky-200' : 'text-sky-200/25'
                          }`}
                        />
                      );
                    })}
                  </div>

                  <span className="mt-2 font-mono text-xs text-sky-100/80 tabular-nums">
                    {noteCounts[d]} not
                  </span>

                  <span className="mt-1 font-mono text-[11px] sm:text-xs font-semibold text-white/95 tabular-nums truncate max-w-full">
                    {rec
                      ? `${rec.bestScore.toLocaleString('id-ID')} · ${rec.bestRank}`
                      : 'Belum main'}
                  </span>
                </button>
              );
            })}
          </div>

          <p className="mt-3 text-xs sm:text-sm text-sky-100/80 max-w-md">
            {selectedMeta.tagline}
          </p>

          {/* Big Unobstructed Start Game Button */}
          <button
            type="button"
            disabled={isLoading}
            onClick={onStart}
            className="mt-6 flex items-center justify-center gap-2.5 rounded-2xl bg-gradient-to-r from-sky-200 via-white to-indigo-200 px-12 py-4 font-display text-base sm:text-lg font-extrabold text-[#061024] shadow-[0_0_38px_rgba(56,189,248,0.62)] transition-all duration-150 hover:scale-[1.04] hover:shadow-[0_0_52px_rgba(125,211,252,0.85)] active:scale-[0.98] disabled:opacity-70 cursor-pointer whitespace-nowrap"
          >
            <Play className="h-5 w-5 fill-[#061024]" />
            {isLoading ? 'Memuat Lagu...' : 'Mulai Bermain'}
          </button>

          <p className="mt-3 font-mono text-[11px] text-sky-100/65 tabular-nums">
            Speed {settings.noteSpeed.toFixed(1)}x · Offset{' '}
            {settings.audioOffsetMs > 0 ? `+${settings.audioOffsetMs}` : settings.audioOffsetMs} ms ·
            4 Jalur (D F J K / Sentuh)
          </p>

          {loadError && (
            <p className="mt-3 rounded-xl border border-rose-300/40 bg-rose-500/20 px-4 py-2 text-xs text-rose-100">
              {loadError}
            </p>
          )}
        </div>
      </main>
    </div>
  );
}
