import { GREETING_AUDIO_SRC, HIHAT_SFX_SRC } from './songData';
import type { JudgmentType, SongTrack } from './types';

/**
 * High-precision Web Audio API engine for 120fps rhythm synchronization,
 * multi-song buffer caching, greeting cheer playback, fade-in song previews,
 * and boosted single-beat hi-hat hit SFX.
 */
export class RhythmAudioEngine {
  private static readonly MAX_CACHED_SONGS = 4;
  private ctx: AudioContext | null = null;
  private songBuffers = new Map<string, AudioBuffer>();
  private loadingSongs = new Map<string, Promise<AudioBuffer>>();
  private activeSongId: string | null = null;
  private activeBuffer: AudioBuffer | null = null;
  private previewSongId: string | null = null;

  private hihatHitBuffer: AudioBuffer | null = null;
  private hihatLoading: Promise<void> | null = null;

  private greetingBuffer: AudioBuffer | null = null;
  private greetingLoading: Promise<AudioBuffer | null> | null = null;
  private greetingSource: AudioBufferSourceNode | null = null;
  private greetingGain: GainNode | null = null;

  private source: AudioBufferSourceNode | null = null;
  private previewSource: AudioBufferSourceNode | null = null;
  private previewGain: GainNode | null = null;
  private previewTimer: number | null = null;
  private previewToken = 0;

  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private sfxCompressor: DynamicsCompressorNode | null = null;
  private analyser: AnalyserNode | null = null;
  private freqData: Uint8Array<ArrayBuffer> = new Uint8Array(new ArrayBuffer(64));

  private startedAtCtxTime = 0;
  private pauseOffsetSec = 0;
  private isPlaying = false;
  private isPreviewing = false;
  private musicVol = 0.85;
  private sfxVol = 0.85;
  private onEndedCb: (() => void) | null = null;
  private greetingActive = false;

  public ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx({ latencyHint: 'interactive' });

      this.musicGain = this.ctx.createGain();
      this.previewGain = this.ctx.createGain();
      this.greetingGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.sfxCompressor = this.ctx.createDynamicsCompressor();
      this.sfxCompressor.threshold.value = -6;
      this.sfxCompressor.knee.value = 12;
      this.sfxCompressor.ratio.value = 3.2;
      this.sfxCompressor.attack.value = 0.002;
      this.sfxCompressor.release.value = 0.06;

      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 128;
      this.analyser.smoothingTimeConstant = 0.68;
      this.freqData = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount));

      this.musicGain.gain.value = this.musicVol;
      this.previewGain.gain.value = 0;
      this.greetingGain.gain.value = Math.min(1, this.musicVol * 1.05);
      // Boosted base SFX gain so all hi-hats cut clearly over the mix and FLICK notes pop loudly
      this.sfxGain.gain.value = this.sfxVol * 1.45;

      this.musicGain.connect(this.analyser);
      this.previewGain.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);

      this.greetingGain.connect(this.ctx.destination);
      this.sfxGain.connect(this.sfxCompressor);
      this.sfxCompressor.connect(this.ctx.destination);
    }
    return this.ctx;
  }

  public async tryResumeContext(): Promise<boolean> {
    const ctx = this.ensureContext();
    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        return false;
      }
    }
    if (ctx.state === 'running') {
      // Eagerly warm hi-hat SFX once audio unlocks so the very first tap has zero hitch
      void this.ensureHihatLoaded();
      return true;
    }
    return false;
  }

  public isContextRunning(): boolean {
    return this.ctx?.state === 'running';
  }

  private async ensureHihatLoaded(): Promise<void> {
    if (this.hihatHitBuffer) return;
    if (this.hihatLoading) return this.hihatLoading;

    this.hihatLoading = (async () => {
      const ctx = this.ensureContext();
      try {
        const res = await fetch(HIHAT_SFX_SRC);
        if (!res.ok) return;
        const arr = await res.arrayBuffer();
        const decoded = await ctx.decodeAudioData(arr);
        this.hihatHitBuffer = sliceSingleHihatHit(ctx, decoded);
      } catch {
        this.hihatHitBuffer = null;
      }
    })();

    await this.hihatLoading;
  }

  private async ensureGreetingLoaded(): Promise<AudioBuffer | null> {
    if (this.greetingBuffer) return this.greetingBuffer;
    if (this.greetingLoading) return this.greetingLoading;

    this.greetingLoading = (async () => {
      const ctx = this.ensureContext();
      try {
        const res = await fetch(GREETING_AUDIO_SRC);
        if (!res.ok) return null;
        const arr = await res.arrayBuffer();
        const decoded = await ctx.decodeAudioData(arr);
        this.greetingBuffer = decoded;
        return decoded;
      } catch {
        return null;
      }
    })();

    return this.greetingLoading;
  }

  private touchSongCache(songId: string, buf: AudioBuffer): void {
    // Re-insert so Map iteration order tracks least-recently-used -> most-recently-used
    if (this.songBuffers.has(songId)) {
      this.songBuffers.delete(songId);
    }
    this.songBuffers.set(songId, buf);
    while (this.songBuffers.size > RhythmAudioEngine.MAX_CACHED_SONGS) {
      let evicted = false;
      for (const oldestKey of this.songBuffers.keys()) {
        if (oldestKey === this.activeSongId || oldestKey === this.previewSongId) continue;
        this.songBuffers.delete(oldestKey);
        evicted = true;
        break;
      }
      if (!evicted) break;
    }
  }

  public async loadSongBuffer(song: SongTrack): Promise<AudioBuffer> {
    const cached = this.songBuffers.get(song.id);
    if (cached) {
      this.touchSongCache(song.id, cached);
      return cached;
    }

    const inflight = this.loadingSongs.get(song.id);
    if (inflight) return inflight;

    const p = (async () => {
      const ctx = this.ensureContext();
      const res = await fetch(song.audioSrc);
      if (!res.ok) throw new Error(`Gagal memuat audio (${res.status})`);
      const arr = await res.arrayBuffer();
      const decoded = await ctx.decodeAudioData(arr);
      this.touchSongCache(song.id, decoded);
      return decoded;
    })();

    this.loadingSongs.set(song.id, p);
    try {
      return await p;
    } finally {
      this.loadingSongs.delete(song.id);
    }
  }

  public async preload(song: SongTrack): Promise<AudioBuffer> {
    await this.tryResumeContext();
    const [buf] = await Promise.all([this.loadSongBuffer(song), this.ensureHihatLoaded()]);
    this.activeSongId = song.id;
    this.activeBuffer = buf;
    return buf;
  }

  public setMusicVolume(v: number): void {
    this.musicVol = Math.max(0, Math.min(1, v));
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(this.musicVol, this.ctx.currentTime, 0.02);
    }
    if (this.greetingGain && this.ctx) {
      this.greetingGain.gain.setTargetAtTime(Math.min(1, this.musicVol * 1.05), this.ctx.currentTime, 0.02);
    }
    if (this.previewGain && this.ctx && this.isPreviewing) {
      const target = this.getPreviewTargetGain();
      this.previewGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.06);
    }
  }

  public setSfxVolume(v: number): void {
    this.sfxVol = Math.max(0, Math.min(1, v));
    if (this.sfxGain && this.ctx) {
      // Boosted base SFX gain; flick notes still punch distinctly louder through the limiter
      this.sfxGain.gain.setTargetAtTime(this.sfxVol * 1.45, this.ctx.currentTime, 0.02);
    }
  }

  private getPreviewTargetGain(): number {
    // Duck softly while the "2, 3, Hearts2Hearts!" greeting chant plays
    const base = Math.max(0, this.musicVol * 0.72);
    return this.greetingActive ? base * 0.34 : base;
  }

  public getDurationMs(): number {
    return this.activeBuffer ? this.activeBuffer.duration * 1000 : 180000;
  }

  /** Plays the extracted "2, 3, Hearts2Hearts!" cheer once on app open. */
  public async playGreeting(): Promise<boolean> {
    const ok = await this.tryResumeContext();
    if (!ok) return false;
    const buf = await this.ensureGreetingLoaded();
    if (!buf || !this.ctx || !this.greetingGain) return false;

    this.stopGreeting();
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.connect(this.greetingGain);
    this.greetingSource = src;
    this.greetingActive = true;

    // Softly duck preview if it's already fading in
    if (this.isPreviewing && this.previewGain) {
      this.previewGain.gain.cancelScheduledValues(this.ctx.currentTime);
      this.previewGain.gain.setTargetAtTime(this.getPreviewTargetGain(), this.ctx.currentTime, 0.08);
    }

    src.onended = () => {
      if (this.greetingSource === src) {
        this.greetingSource = null;
        this.greetingActive = false;
        // Gently bring preview up to full target volume after the greeting finishes
        if (this.isPreviewing && this.previewGain && this.ctx) {
          this.previewGain.gain.cancelScheduledValues(this.ctx.currentTime);
          this.previewGain.gain.setTargetAtTime(this.getPreviewTargetGain(), this.ctx.currentTime, 0.45);
        }
      }
    };

    src.start(this.ctx.currentTime + 0.03);
    return true;
  }

  public stopGreeting(): void {
    this.greetingActive = false;
    if (this.greetingSource) {
      const old = this.greetingSource;
      this.greetingSource = null;
      old.onended = null;
      try {
        old.stop();
      } catch {
        // Already stopped
      }
      old.disconnect();
    }
  }

  /**
   * Plays a smooth fade-in chorus preview of the selected song while staying in the playlist.
   * Calls `onEnded` after `previewDurationMs` (with fade-out) so the playlist can cycle automatically.
   */
  public async startPreview(
    song: SongTrack,
    opts?: { fadeInMs?: number; onEnded?: () => void }
  ): Promise<boolean> {
    const token = ++this.previewToken;
    const ok = await this.tryResumeContext();
    if (!ok || token !== this.previewToken) return false;

    let buf: AudioBuffer;
    try {
      buf = await this.loadSongBuffer(song);
    } catch {
      return false;
    }
    if (token !== this.previewToken || !this.ctx || !this.previewGain) return false;

    this.stopPreviewImmediate();

    const now = this.ctx.currentTime;
    const fadeInSec = (opts?.fadeInMs ?? 1500) / 1000;
    const startSec = Math.max(0, Math.min(song.previewStartMs / 1000, Math.max(0, buf.duration - 10)));
    const playDurSec = Math.min(song.previewDurationMs / 1000, Math.max(4, buf.duration - startSec - 0.2));
    const fadeOutSec = Math.min(1.8, playDurSec * 0.22);

    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.connect(this.previewGain);

    const targetGain = this.getPreviewTargetGain();
    this.previewGain.gain.cancelScheduledValues(now);
    this.previewGain.gain.setValueAtTime(0.001, now);
    this.previewGain.gain.linearRampToValueAtTime(Math.max(0.001, targetGain), now + fadeInSec);

    this.previewSource = src;
    this.previewSongId = song.id;
    this.isPreviewing = true;

    src.start(now + 0.02, startSec);

    // Schedule smooth fade-out & auto-advance callback
    const fadeOutStartMs = Math.max(500, (playDurSec - fadeOutSec) * 1000);
    this.previewTimer = window.setTimeout(() => {
      if (token !== this.previewToken || !this.ctx || !this.previewGain) return;
      const t = this.ctx.currentTime;
      this.previewGain.gain.cancelScheduledValues(t);
      this.previewGain.gain.setValueAtTime(Math.max(0.001, this.previewGain.gain.value), t);
      this.previewGain.gain.linearRampToValueAtTime(0.001, t + fadeOutSec);

      this.previewTimer = window.setTimeout(() => {
        if (token !== this.previewToken) return;
        this.stopPreviewImmediate();
        opts?.onEnded?.();
      }, fadeOutSec * 1000 + 60);
    }, fadeOutStartMs);

    return true;
  }

  public stopPreview(fadeOutMs = 280): void {
    this.previewToken++;
    if (this.previewTimer !== null) {
      window.clearTimeout(this.previewTimer);
      this.previewTimer = null;
    }
    if (!this.previewSource || !this.ctx || !this.previewGain) {
      this.isPreviewing = false;
      return;
    }
    const oldSrc = this.previewSource;
    this.previewSource = null;
    this.isPreviewing = false;

    const now = this.ctx.currentTime;
    const fadeSec = Math.max(0.04, fadeOutMs / 1000);
    this.previewGain.gain.cancelScheduledValues(now);
    this.previewGain.gain.setValueAtTime(Math.max(0.001, this.previewGain.gain.value), now);
    this.previewGain.gain.linearRampToValueAtTime(0.0001, now + fadeSec);

    window.setTimeout(() => {
      try {
        oldSrc.stop();
      } catch {
        // Already stopped
      }
      oldSrc.disconnect();
    }, fadeOutMs + 40);
  }

  private stopPreviewImmediate(): void {
    if (this.previewTimer !== null) {
      window.clearTimeout(this.previewTimer);
      this.previewTimer = null;
    }
    if (this.previewSource) {
      const old = this.previewSource;
      this.previewSource = null;
      try {
        old.stop();
      } catch {
        // Already stopped
      }
      old.disconnect();
    }
    this.isPreviewing = false;
  }

  public startFrom(offsetSec: number, onEnded?: () => void): void {
    const ctx = this.ensureContext();
    if (!this.activeBuffer) return;

    this.stopPreviewImmediate();
    this.stopGreeting();
    this.stopSourceOnly();
    this.onEndedCb = onEnded ?? null;

    if (this.musicGain) {
      this.musicGain.gain.cancelScheduledValues(ctx.currentTime);
      this.musicGain.gain.setValueAtTime(this.musicVol, ctx.currentTime);
    }

    const src = ctx.createBufferSource();
    src.buffer = this.activeBuffer;
    src.connect(this.musicGain!);

    const clampedOffset = Math.max(0, Math.min(offsetSec, this.activeBuffer.duration - 0.05));
    const startDelay = 0.04;
    this.startedAtCtxTime = ctx.currentTime + startDelay - clampedOffset;
    this.pauseOffsetSec = clampedOffset;
    this.isPlaying = true;

    src.onended = () => {
      if (this.source === src && this.isPlaying) {
        this.isPlaying = false;
        this.source = null;
        this.onEndedCb?.();
      }
    };

    this.source = src;
    src.start(ctx.currentTime + startDelay, clampedOffset);
  }

  public pause(): number {
    if (!this.isPlaying || !this.ctx) return this.pauseOffsetSec * 1000;
    const elapsed = Math.max(0, this.ctx.currentTime - this.startedAtCtxTime);
    this.pauseOffsetSec = elapsed;
    this.isPlaying = false;
    this.stopSourceOnly();
    return elapsed * 1000;
  }

  public resume(onEnded?: () => void): void {
    if (this.isPlaying || !this.activeBuffer) return;
    this.startFrom(this.pauseOffsetSec, onEnded ?? this.onEndedCb ?? undefined);
  }

  public stop(): void {
    this.isPlaying = false;
    this.pauseOffsetSec = 0;
    this.onEndedCb = null;
    this.stopSourceOnly();
  }

  private stopSourceOnly(): void {
    if (this.source) {
      const old = this.source;
      this.source = null;
      old.onended = null;
      try {
        old.stop();
      } catch {
        // Already stopped
      }
      old.disconnect();
    }
  }

  public getCurrentTimeMs(): number {
    if (!this.ctx) return this.pauseOffsetSec * 1000;
    if (!this.isPlaying) return this.pauseOffsetSec * 1000;
    return (this.ctx.currentTime - this.startedAtCtxTime) * 1000;
  }

  public getAudioVisuals(): { bins: Uint8Array; bass: number; energy: number } {
    if (!this.analyser || (!this.isPlaying && !this.isPreviewing)) {
      return { bins: this.freqData, bass: 0, energy: 0 };
    }
    this.analyser.getByteFrequencyData(this.freqData);
    let bassSum = 0;
    for (let i = 0; i < 6; i++) bassSum += this.freqData[i];
    let totalSum = 0;
    const count = Math.min(32, this.freqData.length);
    for (let i = 0; i < count; i++) totalSum += this.freqData[i];
    return {
      bins: this.freqData,
      bass: bassSum / (6 * 255),
      energy: totalSum / (count * 255),
    };
  }

  /** Plays a crisp single hi-hat hit — extra loud & bright ONLY on upward-swipe FLICK notes! */
  public playHitSound(judgment: JudgmentType, lane: number, isFlick = false): void {
    if (!this.sfxGain || this.sfxVol <= 0.01 || judgment === 'MISS') return;
    const ctx = this.ensureContext();
    if (ctx.state === 'suspended') void ctx.resume();
    const now = ctx.currentTime;

    if (this.hihatHitBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.hihatHitBuffer;
      const laneDetune = (lane - 1.5) * 0.015;
      const baseRate = isFlick
        ? judgment === 'PERFECT'
          ? 1.12
          : judgment === 'GREAT'
            ? 1.08
            : 1.03
        : judgment === 'PERFECT'
          ? 1.02
          : judgment === 'GREAT'
            ? 0.98
            : 0.94;
      src.playbackRate.value = baseRate + laneDetune;

      const gain = ctx.createGain();
      // Raised hi-hat levels across every note, with FLICK notes kept extra loud & punchy
      const vol = isFlick
        ? judgment === 'PERFECT'
          ? 2.75
          : judgment === 'GREAT'
            ? 2.35
            : 1.95
        : judgment === 'PERFECT'
          ? 0.72
          : judgment === 'GREAT'
            ? 0.58
            : 0.44;
      gain.gain.setValueAtTime(vol, now);
      src.connect(gain);
      gain.connect(this.sfxGain);
      src.onended = () => {
        src.disconnect();
        gain.disconnect();
      };
      src.start(now);
      return;
    }

    // Fallback tight click if sample failed to decode
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(isFlick ? 1760 : judgment === 'PERFECT' ? 1400 : 1080, now);
    osc.frequency.exponentialRampToValueAtTime(isFlick ? 620 : 480, now + (isFlick ? 0.06 : 0.045));
    env.gain.setValueAtTime(0.001, now);
    env.gain.linearRampToValueAtTime(isFlick ? 0.62 : 0.26, now + 0.003);
    env.gain.exponentialRampToValueAtTime(0.001, now + (isFlick ? 0.07 : 0.05));
    osc.connect(env);
    env.connect(this.sfxGain);
    osc.onended = () => {
      osc.disconnect();
      env.disconnect();
    };
    osc.start(now);
    osc.stop(now + (isFlick ? 0.075 : 0.055));
  }

  public playMetronomeClick(accent = false): void {
    const ctx = this.ensureContext();
    if (ctx.state === 'suspended') void ctx.resume();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(accent ? 1320 : 880, now);
    osc.frequency.exponentialRampToValueAtTime(accent ? 660 : 440, now + 0.04);

    env.gain.setValueAtTime(0.001, now);
    env.gain.linearRampToValueAtTime(accent ? 0.35 : 0.22, now + 0.002);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.06);

    osc.connect(env);
    env.connect(ctx.destination);
    osc.onended = () => {
      osc.disconnect();
      env.disconnect();
    };
    osc.start(now);
    osc.stop(now + 0.065);
  }

  public getActiveSongId(): string | null {
    return this.activeSongId;
  }

  public destroy(): void {
    this.stop();
    this.stopPreviewImmediate();
    this.stopGreeting();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}

/**
 * Extracts exactly ONE clean closed hi-hat hit (measured peak around 803ms–863ms
 * in the attached Hihat_Samples MP3) and peak-normalizes it with smooth micro fades
 * so there is zero double-hit bleed and crisp punch on every tap.
 */
function sliceSingleHihatHit(ctx: AudioContext, full: AudioBuffer): AudioBuffer {
  const sr = full.sampleRate;
  const startSec = 0.8;
  const durSec = 0.085;
  const startIdx = Math.min(Math.floor(startSec * sr), Math.max(0, full.length - 1));
  const length = Math.max(64, Math.min(Math.floor(durSec * sr), full.length - startIdx));
  const channels = full.numberOfChannels;

  let maxAbs = 0.001;
  for (let ch = 0; ch < channels; ch++) {
    const srcData = full.getChannelData(ch);
    for (let i = 0; i < length; i++) {
      const a = Math.abs(srcData[startIdx + i]);
      if (a > maxAbs) maxAbs = a;
    }
  }
  const normGain = Math.min(4.6, 0.96 / maxAbs);
  const fadeInLen = Math.max(8, Math.floor(0.0015 * sr));
  const fadeOutStart = Math.floor(length * 0.48);

  const out = ctx.createBuffer(channels, length, sr);
  for (let ch = 0; ch < channels; ch++) {
    const srcData = full.getChannelData(ch);
    const dstData = out.getChannelData(ch);
    for (let i = 0; i < length; i++) {
      let env = 1;
      if (i < fadeInLen) {
        env = i / fadeInLen;
      } else if (i > fadeOutStart) {
        const t = (i - fadeOutStart) / (length - fadeOutStart);
        env = Math.pow(1 - t, 1.8);
      }
      dstData[i] = srcData[startIdx + i] * normGain * env;
    }
  }
  return out;
}
