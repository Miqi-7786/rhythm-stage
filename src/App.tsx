import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActiveHud, CountdownOverlay, PauseModal, SummaryModal } from './components/HudAndModals';
import { RhythmCanvas } from './components/RhythmCanvas';
import { SettingsModal } from './components/SettingsModal';
import { StageBackground } from './components/StageBackground';
import { TitleOverlay } from './components/TitleOverlay';
import { RhythmAudioEngine } from './game/audioEngine';
import { buildChart } from './game/chartGenerator';
import { getSongById, SONGS } from './game/songData';
import {
  clearRecords,
  computeRank,
  loadRecords,
  loadSettings,
  type RecordMap,
  saveRecordIfBest,
  saveSettings,
} from './game/storage';
import type {
  Difficulty,
  GameMode,
  GameStats,
  MenuPage,
  Note,
  RankGrade,
  SongTrack,
  UserSettings,
} from './game/types';

const INITIAL_STATS: GameStats = {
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
  totalNotes: 0,
  progress: 0,
  sectionLabel: 'Intro',
  currentLyric: null,
};

export default function App() {
  const audioRef = useRef<RhythmAudioEngine | null>(null);
  if (!audioRef.current) {
    audioRef.current = new RhythmAudioEngine();
  }
  const audioEngine = audioRef.current;

  // Shared GPU DOM ref driven directly by the RAF loop (zero React re-renders per frame!)
  const stageMotionRef = useRef<HTMLDivElement | null>(null);
  const flushStatsRef = useRef<(() => GameStats) | null>(null);

  const [mode, setMode] = useState<GameMode>('TITLE_MENU');
  const [menuPage, setMenuPage] = useState<MenuPage>('LOBBY');
  const [selectedSongId, setSelectedSongId] = useState<string>(SONGS[0].id);
  const [difficulty, setDifficulty] = useState<Difficulty>('normal');
  const [settings, setSettings] = useState<UserSettings>(() => loadSettings());
  const [records, setRecords] = useState<RecordMap>(() => loadRecords());
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [previewEnabled, setPreviewEnabled] = useState(true);
  const [previewPlaying, setPreviewPlaying] = useState(false);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);

  const selectedSong = useMemo(() => getSongById(selectedSongId), [selectedSongId]);

  const [notes, setNotes] = useState<Note[]>([]);
  const [runId, setRunId] = useState(0);
  const [stats, setStats] = useState<GameStats>(INITIAL_STATS);
  const statsRef = useRef<GameStats>(INITIAL_STATS);
  statsRef.current = stats;

  const modeRef = useRef<GameMode>(mode);
  modeRef.current = mode;
  const previewEnabledRef = useRef(previewEnabled);
  previewEnabledRef.current = previewEnabled;
  const selectedSongRef = useRef(selectedSong);
  selectedSongRef.current = selectedSong;
  const greetingPlayedRef = useRef(false);

  const [sectionState, setSectionState] = useState<{
    id: string;
    mode: 'group' | 'cards';
    cardStep: number;
  }>({ id: 'intro', mode: 'group', cardStep: 0 });

  const [countdown, setCountdown] = useState(3);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [summaryMeta, setSummaryMeta] = useState<{
    rank: RankGrade;
    isNewBest: boolean;
    fullCombo: boolean;
  }>({ rank: 'C', isNewBest: false, fullCombo: false });

  const countdownTimerRef = useRef<number | null>(null);

  useEffect(() => {
    audioEngine.setMusicVolume(settings.musicVolume);
    audioEngine.setSfxVolume(settings.sfxVolume);
    saveSettings(settings);
  }, [audioEngine, settings]);

  useEffect(() => {
    return () => {
      if (countdownTimerRef.current !== null) {
        window.clearInterval(countdownTimerRef.current);
      }
      audioEngine.destroy();
    };
  }, [audioEngine]);

  const playSongPreview = useCallback(
    async (song: SongTrack, options?: { withGreeting?: boolean; fadeInMs?: number }) => {
      if (!previewEnabledRef.current || modeRef.current !== 'TITLE_MENU') {
        setPreviewPlaying(false);
        return;
      }

      if (options?.withGreeting && !greetingPlayedRef.current) {
        const greeted = await audioEngine.playGreeting();
        if (greeted) {
          greetingPlayedRef.current = true;
        }
      }

      setPreviewPlaying(false);
      const started = await audioEngine.startPreview(song, {
        fadeInMs: options?.fadeInMs ?? 1450,
        onEnded: () => {
          // Auto-advance across the playlist while user is browsing the menu
          if (modeRef.current !== 'TITLE_MENU' || !previewEnabledRef.current) return;
          const curIdx = SONGS.findIndex((s) => s.id === selectedSongRef.current.id);
          const nextSong = SONGS[(curIdx + 1) % SONGS.length];
          setSelectedSongId(nextSong.id);
          void playSongPreview(nextSong, { fadeInMs: 1450 });
        },
      });

      if (started) {
        setAutoplayBlocked(false);
        setPreviewPlaying(true);
      } else if (!audioEngine.isContextRunning()) {
        setAutoplayBlocked(true);
        setPreviewPlaying(false);
      }
    },
    [audioEngine]
  );

  // Attempt greeting ("2, 3, Hearts2Hearts!") + fade-in preview on app open;
  // gracefully unlock on the very first user interaction if browser blocks autoplay.
  useEffect(() => {
    let cancelled = false;

    const tryBootAudio = async () => {
      if (cancelled || modeRef.current !== 'TITLE_MENU') return;
      const resumed = await audioEngine.tryResumeContext();
      if (!resumed) {
        if (!cancelled) setAutoplayBlocked(true);
        return;
      }
      if (!cancelled) {
        setAutoplayBlocked(false);
        await playSongPreview(selectedSongRef.current, { withGreeting: true, fadeInMs: 1600 });
      }
    };

    void tryBootAudio();

    const unlockOnGesture = () => {
      if (modeRef.current !== 'TITLE_MENU') return;
      if (!audioEngine.isContextRunning() || !greetingPlayedRef.current) {
        void tryBootAudio();
      }
      window.removeEventListener('pointerdown', unlockOnGesture);
      window.removeEventListener('keydown', unlockOnGesture);
    };

    window.addEventListener('pointerdown', unlockOnGesture, { once: true });
    window.addEventListener('keydown', unlockOnGesture, { once: true });

    return () => {
      cancelled = true;
      window.removeEventListener('pointerdown', unlockOnGesture);
      window.removeEventListener('keydown', unlockOnGesture);
    };
  }, [audioEngine, playSongPreview]);

  const handleSelectSong = useCallback(
    (song: SongTrack) => {
      setLoadError(null);
      setSelectedSongId(song.id);
      if (previewEnabledRef.current) {
        // Stay on playlist menu and play fade-in preview!
        void playSongPreview(song, { withGreeting: !greetingPlayedRef.current, fadeInMs: 1400 });
      }
    },
    [playSongPreview]
  );

  const handleStepSong = useCallback(
    (dir: -1 | 1) => {
      const curIdx = SONGS.findIndex((s) => s.id === selectedSongId);
      const nextSong = SONGS[(curIdx + dir + SONGS.length) % SONGS.length];
      handleSelectSong(nextSong);
    },
    [handleSelectSong, selectedSongId]
  );

  const handleTogglePreview = useCallback(() => {
    setPreviewEnabled((prev) => {
      const next = !prev;
      previewEnabledRef.current = next;
      if (!next) {
        audioEngine.stopPreview(220);
        audioEngine.stopGreeting();
        setPreviewPlaying(false);
      } else {
        void playSongPreview(selectedSongRef.current, {
          withGreeting: !greetingPlayedRef.current,
          fadeInMs: 1200,
        });
      }
      return next;
    });
  }, [audioEngine, playSongPreview]);

  const handleUnlockAudio = useCallback(() => {
    setPreviewEnabled(true);
    previewEnabledRef.current = true;
    void playSongPreview(selectedSongRef.current, { withGreeting: true, fadeInMs: 1400 });
  }, [playSongPreview]);

  const handleReplayGreeting = useCallback(() => {
    setAutoplayBlocked(false);
    greetingPlayedRef.current = true;
    void audioEngine.playGreeting();
  }, [audioEngine]);

  const handleNavigatePage = useCallback((nextPage: MenuPage) => {
    setLoadError(null);
    setMenuPage(nextPage);
  }, []);

  const finishSong = useCallback((song: SongTrack, diff: Difficulty) => {
    const s = flushStatsRef.current ? flushStatsRef.current() : statsRef.current;
    const rank = computeRank(s.accuracy, s.miss);
    const fullCombo = s.miss === 0 && s.totalNotes > 0;
    const { records: nextRecords, isNewBest } = saveRecordIfBest(song.id, diff, {
      score: s.score,
      accuracy: Number(s.accuracy.toFixed(1)),
      maxCombo: s.maxCombo,
      rank,
      fullCombo,
    });
    setRecords(nextRecords);
    setSummaryMeta({ rank, isNewBest, fullCombo });
    setMode('ROUND_SUMMARY');
  }, []);

  const clearCountdown = () => {
    if (countdownTimerRef.current !== null) {
      window.clearInterval(countdownTimerRef.current);
      countdownTimerRef.current = null;
    }
  };

  const startGame = useCallback(
    async (song: SongTrack = selectedSong, targetDifficulty: Difficulty = difficulty) => {
      clearCountdown();
      audioEngine.stopPreview(180);
      audioEngine.stopGreeting();
      audioEngine.stop();
      setPreviewPlaying(false);
      setLoadError(null);
      setMode('LOADING');

      try {
        await audioEngine.preload(song);
      } catch {
        setLoadError('Tidak dapat memuat file lagu. Pastikan audio tersedia lalu coba lagi.');
        setMenuPage('DIFFICULTY_SELECT');
        setMode('TITLE_MENU');
        return;
      }

      const generated = buildChart(song, targetDifficulty);
      setDifficulty(targetDifficulty);
      setNotes(generated);
      setRunId((id) => id + 1);
      setSectionState({ id: 'intro', mode: 'group', cardStep: 0 });
      setCountdown(3);
      setMode('COUNTDOWN');

      let current = 3;
      audioEngine.playMetronomeClick(true);
      countdownTimerRef.current = window.setInterval(() => {
        current -= 1;
        if (current > 0) {
          setCountdown(current);
          audioEngine.playMetronomeClick(false);
        } else {
          clearCountdown();
          setMode('PLAYING');
          audioEngine.startFrom(0, () => finishSong(song, targetDifficulty));
        }
      }, 650);
    },
    [audioEngine, difficulty, finishSong, selectedSong]
  );

  const handlePause = useCallback(() => {
    if (mode !== 'PLAYING') return;
    audioEngine.pause();
    setMode('PAUSED');
  }, [audioEngine, mode]);

  const handleResume = useCallback(() => {
    if (mode !== 'PAUSED') return;
    setSettingsOpen(false);
    setMode('PLAYING');
    audioEngine.resume(() => finishSong(selectedSong, difficulty));
  }, [audioEngine, difficulty, finishSong, mode, selectedSong]);

  const handleExitToMenu = useCallback(() => {
    clearCountdown();
    audioEngine.stop();
    setSettingsOpen(false);
    setSectionState({ id: 'intro', mode: 'group', cardStep: 0 });
    setMenuPage('SONG_SELECT');
    modeRef.current = 'TITLE_MENU';
    setMode('TITLE_MENU');
    if (previewEnabledRef.current) {
      void playSongPreview(selectedSongRef.current, { fadeInMs: 1200 });
    }
  }, [audioEngine, playSongPreview]);

  const handleSectionChange = useCallback(
    (id: string, secMode: 'group' | 'cards', cardStep: number) => {
      setSectionState({ id, mode: secMode, cardStep });
    },
    []
  );

  const handleStatsUpdate = useCallback((next: GameStats) => {
    setStats(next);
  }, []);

  const handleSelectPhoto = useCallback((photoId: string) => {
    setSettings((prev) => ({
      ...prev,
      slideshowEnabled: false,
      selectedPhotoId: photoId,
    }));
  }, []);

  const handleToggleSlideshow = useCallback(() => {
    setSettings((prev) => ({
      ...prev,
      slideshowEnabled: !prev.slideshowEnabled,
    }));
  }, []);

  const handleResetRecords = useCallback(() => {
    clearRecords();
    setRecords({});
  }, []);

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#061024]">
      <StageBackground
        song={selectedSong}
        mode={mode}
        sectionId={sectionState.id}
        sectionMode={sectionState.mode}
        cardStep={sectionState.cardStep}
        fever={stats.fever && mode === 'PLAYING'}
        settings={settings}
        stageMotionRef={stageMotionRef}
      />

      <RhythmCanvas
        audioEngine={audioEngine}
        song={selectedSong}
        mode={mode}
        difficulty={difficulty}
        notes={notes}
        runId={runId}
        settings={settings}
        stageMotionRef={stageMotionRef}
        flushStatsRef={flushStatsRef}
        onStatsUpdate={handleStatsUpdate}
        onSectionChange={handleSectionChange}
        onRequestPause={handlePause}
      />

      {(mode === 'TITLE_MENU' || mode === 'LOADING') && (
        <TitleOverlay
          page={menuPage}
          songs={SONGS}
          selectedSong={selectedSong}
          difficulty={difficulty}
          records={records}
          settings={settings}
          isLoading={mode === 'LOADING'}
          loadError={loadError}
          previewEnabled={previewEnabled}
          previewPlaying={previewPlaying}
          autoplayBlocked={autoplayBlocked}
          onNavigatePage={handleNavigatePage}
          onSelectSong={handleSelectSong}
          onStepSong={handleStepSong}
          onTogglePreview={handleTogglePreview}
          onUnlockAudio={handleUnlockAudio}
          onReplayGreeting={handleReplayGreeting}
          onSelectDifficulty={setDifficulty}
          onStart={() => void startGame(selectedSong, difficulty)}
          onOpenSettings={() => setSettingsOpen(true)}
          onSelectPhoto={handleSelectPhoto}
          onToggleSlideshow={handleToggleSlideshow}
        />
      )}

      {(mode === 'PLAYING' || mode === 'COUNTDOWN' || mode === 'PAUSED') && (
        <ActiveHud
          song={selectedSong}
          difficulty={difficulty}
          stats={stats}
          onPause={handlePause}
        />
      )}

      {mode === 'COUNTDOWN' && <CountdownOverlay value={countdown} />}

      {mode === 'PAUSED' && !settingsOpen && (
        <PauseModal
          song={selectedSong}
          onResume={handleResume}
          onRestart={() => void startGame(selectedSong, difficulty)}
          onOpenSettings={() => setSettingsOpen(true)}
          onExit={handleExitToMenu}
        />
      )}

      {mode === 'ROUND_SUMMARY' && (
        <SummaryModal
          song={selectedSong}
          difficulty={difficulty}
          stats={stats}
          rank={summaryMeta.rank}
          isNewBest={summaryMeta.isNewBest}
          fullCombo={summaryMeta.fullCombo}
          onPlayAgain={() => void startGame(selectedSong, difficulty)}
          onChooseDifficulty={handleExitToMenu}
        />
      )}

      <SettingsModal
        open={settingsOpen}
        song={selectedSong}
        settings={settings}
        audioEngine={audioEngine}
        onChange={setSettings}
        onResetRecords={handleResetRecords}
        onClose={() => setSettingsOpen(false)}
      />
    </div>
  );
}
