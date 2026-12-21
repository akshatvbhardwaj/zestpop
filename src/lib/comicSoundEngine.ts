"use client";

import type { PanelReactionType } from "@/components/ComicPanel";

/**
 * Lightweight, zero-dependency Web Audio API comic sound-effect synthesizer.
 * Syncs subtle, tactile SFX to scroll-triggered panel reactions and cart pops.
 */
class ComicSoundEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock(): boolean {
    const ctx = this.ensureContext();
    return Boolean(ctx && ctx.state === "running");
  }

  public isRunning(): boolean {
    return Boolean(this.ctx && this.ctx.state === "running");
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const length = ctx.sampleRate * 1.2;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  public playPanelReaction(reaction: PanelReactionType): void {
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== "running") return;

    const now = ctx.currentTime;

    switch (reaction) {
      case "slump": {
        // Gentle downward exhausted sigh
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(210, now);
        osc.frequency.exponentialRampToValueAtTime(105, now + 0.55);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.07, now + 0.08);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.6);
        osc.connect(gain).connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.62);
        break;
      }

      case "surprise": {
        // Comic double-take "HMM?!" spring chirp + citrus shimmer
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(340, now);
        osc.frequency.exponentialRampToValueAtTime(740, now + 0.14);
        osc.frequency.exponentialRampToValueAtTime(620, now + 0.24);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.11, now + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);
        osc.connect(gain).connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.32);

        // High lime sparkle ping
        const ping = ctx.createOscillator();
        const pingGain = ctx.createGain();
        ping.type = "triangle";
        ping.frequency.setValueAtTime(1280, now + 0.1);
        pingGain.gain.setValueAtTime(0.001, now + 0.1);
        pingGain.gain.linearRampToValueAtTime(0.07, now + 0.12);
        pingGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.36);
        ping.connect(pingGain).connect(ctx.destination);
        ping.start(now + 0.1);
        ping.stop(now + 0.38);
        break;
      }

      case "impact": {
        // Authentic soda can CRACK! + sparkling FZZZ!
        const clickOsc = ctx.createOscillator();
        const clickGain = ctx.createGain();
        clickOsc.type = "square";
        clickOsc.frequency.setValueAtTime(1750, now);
        clickOsc.frequency.exponentialRampToValueAtTime(220, now + 0.06);
        clickGain.gain.setValueAtTime(0.14, now);
        clickGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);
        clickOsc.connect(clickGain).connect(ctx.destination);
        clickOsc.start(now);
        clickOsc.stop(now + 0.08);

        // Effervescent fizz hiss (bandpass/highpass white noise)
        const noise = ctx.createBufferSource();
        noise.buffer = this.getNoiseBuffer(ctx);
        const filter = ctx.createBiquadFilter();
        filter.type = "highpass";
        filter.frequency.setValueAtTime(3400, now + 0.04);
        const noiseGain = ctx.createGain();
        noiseGain.gain.setValueAtTime(0.001, now + 0.03);
        noiseGain.gain.linearRampToValueAtTime(0.11, now + 0.09);
        noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.68);
        noise.connect(filter).connect(noiseGain).connect(ctx.destination);
        noise.start(now + 0.03);
        noise.stop(now + 0.72);
        break;
      }

      case "electrified": {
        // WHOOSH + electrified comic power-chord burst
        const noise = ctx.createBufferSource();
        noise.buffer = this.getNoiseBuffer(ctx);
        const sweep = ctx.createBiquadFilter();
        sweep.type = "bandpass";
        sweep.Q.setValueAtTime(2.5, now);
        sweep.frequency.setValueAtTime(260, now);
        sweep.frequency.exponentialRampToValueAtTime(2400, now + 0.25);
        const sweepGain = ctx.createGain();
        sweepGain.gain.setValueAtTime(0.001, now);
        sweepGain.gain.linearRampToValueAtTime(0.12, now + 0.09);
        sweepGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);
        noise.connect(sweep).connect(sweepGain).connect(ctx.destination);
        noise.start(now);
        noise.stop(now + 0.36);

        // Sunlit electric chord (C5, E5, G5)
        [523.25, 659.25, 783.99].forEach((freq, i) => {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = "sawtooth";
          osc.frequency.setValueAtTime(freq, now + 0.1 + i * 0.025);
          const lp = ctx.createBiquadFilter();
          lp.type = "lowpass";
          lp.frequency.setValueAtTime(2200, now + 0.1);
          g.gain.setValueAtTime(0.001, now + 0.1 + i * 0.025);
          g.gain.linearRampToValueAtTime(0.055, now + 0.13 + i * 0.025);
          g.gain.exponentialRampToValueAtTime(0.0001, now + 0.52);
          osc.connect(lp).connect(g).connect(ctx.destination);
          osc.start(now + 0.1 + i * 0.025);
          osc.stop(now + 0.55);
        });
        break;
      }

      case "finale": {
        // Triumphant rooftop ZEST! rising chime triad
        [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          const t = now + i * 0.065;
          osc.type = "triangle";
          osc.frequency.setValueAtTime(freq, t);
          gain.gain.setValueAtTime(0.001, t);
          gain.gain.linearRampToValueAtTime(0.08, t + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
          osc.connect(gain).connect(ctx.destination);
          osc.start(t);
          osc.stop(t + 0.45);
        });
        break;
      }
    }
  }

  public playBubblePop(): void {
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== "running") return;

    const now = ctx.currentTime;
    // Rapid cluster of fizzy citrus bubble pops
    [0, 0.055, 0.11, 0.16].forEach((offset, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const baseFreq = 320 + idx * 125;
      osc.type = "sine";
      osc.frequency.setValueAtTime(baseFreq, now + offset);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 2.1, now + offset + 0.065);
      gain.gain.setValueAtTime(0.001, now + offset);
      gain.gain.linearRampToValueAtTime(0.11, now + offset + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.08);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.09);
    });
  }

  public playCartDing(): void {
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== "running") return;

    const now = ctx.currentTime;
    [880, 1318.5].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = now + idx * 0.055;
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.095, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.28);
    });
  }
}

export const comicSound = new ComicSoundEngine();
