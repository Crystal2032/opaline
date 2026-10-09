// Plays a PlaybackSource. Streams and local files go through one <audio>
// element (WebView2 decodes MP3, FLAC, WAV, AAC/M4A, Ogg Vorbis and Opus);
// simulated sources advance a clock instead.

import type { PlaybackSource } from "@/music/MusicProvider";

export interface EngineEvents {
  time: (seconds: number) => void;
  duration: (seconds: number) => void;
  ended: () => void;
  error: (message: string) => void;
  /** The engine started or stopped on its own (autoplay refused, stalled source). */
  playing: (playing: boolean) => void;
}

const MEDIA_ERRORS: Record<number, string> = {
  1: "Playback was stopped.",
  2: "The file couldn't be read.",
  3: "The file is damaged or uses an unsupported codec.",
  4: "This file type can't be played.",
};

export class AudioEngine {
  private audio = new Audio();
  private mode: "none" | "url" | "simulated" = "none";
  private wantPlaying = false;
  /** False from a new load until audio actually starts, so pauses caused by loading are ignored. */
  private settled = false;
  private pendingSeek: number | null = null;
  private frame = 0;
  private last = 0;
  private simPosition = 0;
  private simDuration = 0;

  constructor(private on: EngineEvents) {
    const a = this.audio;
    a.preload = "auto";
    a.addEventListener("loadedmetadata", () => {
      if (Number.isFinite(a.duration)) on.duration(a.duration);
      if (this.pendingSeek !== null) {
        a.currentTime = Math.min(this.pendingSeek, Math.max(0, a.duration - 0.5));
        this.pendingSeek = null;
      }
    });
    a.addEventListener("ended", () => this.mode === "url" && on.ended());
    a.addEventListener("error", () => {
      if (this.mode === "url" && a.error) on.error(MEDIA_ERRORS[a.error.code] ?? "The file couldn't be played.");
    });
    a.addEventListener("playing", () => (this.settled = true));
    a.addEventListener("pause", () => {
      // Paused by the system (device removed, media key handled elsewhere).
      if (this.mode === "url" && this.settled && this.wantPlaying && !a.ended) {
        this.wantPlaying = false;
        on.playing(false);
      }
    });
  }

  load(source: PlaybackSource, opts: { at: number; autoplay: boolean; duration: number }) {
    this.stopClock();
    this.settled = false;
    this.wantPlaying = opts.autoplay;
    if (source.kind === "url") {
      this.mode = "url";
      this.pendingSeek = opts.at > 0.5 ? opts.at : null;
      this.audio.src = source.url;
      if (opts.autoplay) this.startAudio();
    } else {
      this.mode = "simulated";
      this.audio.removeAttribute("src");
      this.audio.load();
      this.simPosition = opts.at;
      this.simDuration = opts.duration;
      if (opts.autoplay) this.startClock();
    }
  }

  unload() {
    this.stopClock();
    this.mode = "none";
    this.wantPlaying = false;
    this.audio.pause();
    this.audio.removeAttribute("src");
    this.audio.load();
  }

  play() {
    this.wantPlaying = true;
    if (this.mode === "url") this.startAudio();
    else if (this.mode === "simulated") this.startClock();
  }

  pause() {
    this.wantPlaying = false;
    this.stopClock();
    if (this.mode === "url") this.audio.pause();
  }

  seek(seconds: number) {
    if (this.mode === "url") {
      if (this.audio.readyState >= 1) this.audio.currentTime = seconds;
      else this.pendingSeek = seconds;
    } else {
      this.simPosition = seconds;
    }
    this.on.time(seconds);
  }

  /** Volume 0..1 on a perceptual curve. */
  setVolume(volume: number, muted: boolean) {
    this.audio.volume = Math.min(1, Math.max(0, volume * volume));
    this.audio.muted = muted;
  }

  private startAudio() {
    this.audio.play().then(
      () => this.startClock(),
      (e: DOMException) => {
        if (e.name === "AbortError") return; // replaced by the next load
        this.wantPlaying = false;
        this.on.playing(false);
        if (e.name !== "NotAllowedError") this.on.error(e.message);
      },
    );
  }

  /** Reports position every frame, so the progress bar moves smoothly. */
  private startClock() {
    if (this.frame) return;
    this.last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.25, (now - this.last) / 1000);
      this.last = now;
      if (this.mode === "url") {
        this.on.time(this.audio.currentTime);
      } else if (this.mode === "simulated") {
        this.simPosition += dt;
        if (this.simDuration && this.simPosition >= this.simDuration) {
          this.simPosition = this.simDuration;
          this.on.time(this.simPosition);
          this.frame = 0;
          this.on.ended();
          return;
        }
        this.on.time(this.simPosition);
      }
      this.frame = requestAnimationFrame(loop);
    };
    this.frame = requestAnimationFrame(loop);
  }

  private stopClock() {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
  }
}
