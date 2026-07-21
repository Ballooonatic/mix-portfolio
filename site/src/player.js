// Synced A/B playback engine. Both versions of a song play simultaneously
// through separate gain nodes; toggling crossfades between them (~30ms) so
// the comparison is seamless and stays at the exact same timestamp.

const FADE = 0.03;

let ctx = null;
const getCtx = () => (ctx ??= new (window.AudioContext || window.webkitAudioContext)());

const bufferCache = new Map();

async function loadBuffer(src) {
  if (!bufferCache.has(src)) {
    bufferCache.set(
      src,
      fetch(src)
        .then((r) => {
          if (!r.ok) throw new Error(`Failed to fetch ${src}`);
          return r.arrayBuffer();
        })
        .then((data) => getCtx().decodeAudioData(data))
        .catch((err) => {
          bufferCache.delete(src);
          throw err;
        })
    );
  }
  return bufferCache.get(src);
}

export class ABPlayer {
  /**
   * @param {object} song manifest entry with raw + mixes
   * @param {(state: object) => void} onChange UI callback
   */
  constructor(song, onChange) {
    this.song = song;
    this.onChange = onChange;
    this.mode = "mix"; // 'raw' | 'mix' — what's currently audible
    this.mixIndex = Math.max(0, (song.mixes?.length ?? 0) - 1); // default to newest mix
    this.playing = false;
    this.loading = false;
    this.offset = 0; // seconds into the song when paused / at last start
    this.startedAt = 0; // ctx.currentTime when playback began
    this.nodes = null; // { rawSrc, mixSrc, rawGain, mixGain }
  }

  get duration() {
    return this.song.duration;
  }

  get currentMix() {
    return this.song.mixes[this.mixIndex];
  }

  get position() {
    if (!this.playing) return this.offset;
    return Math.min(this.duration, this.offset + getCtx().currentTime - this.startedAt);
  }

  emit() {
    this.onChange({
      playing: this.playing,
      loading: this.loading,
      mode: this.mode,
      mixIndex: this.mixIndex,
      position: this.position,
    });
  }

  async play() {
    if (this.playing || this.loading) return;
    if (!this.currentMix) {
      console.error(`No mix available for "${this.song.title}"`);
      return;
    }
    this.loading = true;
    this.emit();
    try {
      const [rawBuf, mixBuf] = await Promise.all([
        loadBuffer(this.song.raw.src),
        loadBuffer(this.currentMix.src),
      ]);
      const c = getCtx();
      if (c.state === "suspended") await c.resume();
      if (this.offset >= this.duration) this.offset = 0;
      this._startNodes(rawBuf, mixBuf, this.offset);
      this.playing = true;
    } catch (err) {
      console.error(`Failed to play "${this.song.title}":`, err);
      this.playing = false;
      this._stopNodes();
    } finally {
      this.loading = false;
      this.emit();
    }
  }

  _startNodes(rawBuf, mixBuf, offset) {
    const c = getCtx();
    this._stopNodes();

    const make = (buf, audible) => {
      const src = c.createBufferSource();
      src.buffer = buf;
      const gain = c.createGain();
      gain.gain.value = audible ? 1 : 0;
      src.connect(gain).connect(c.destination);
      src.start(0, offset);
      return { src, gain };
    };

    const raw = make(rawBuf, this.mode === "raw");
    const mix = make(mixBuf, this.mode === "mix");
    this.nodes = { rawSrc: raw.src, mixSrc: mix.src, rawGain: raw.gain, mixGain: mix.gain };
    this.startedAt = c.currentTime;
    this.offset = offset;

    // The two buffers can differ in length by a hair; end when the raw ends.
    this.nodes.rawSrc.onended = () => {
      if (this.playing) {
        this.playing = false;
        this.offset = 0;
        this._stopNodes();
        this.emit();
      }
    };
  }

  _stopNodes() {
    if (!this.nodes) return;
    this.nodes.rawSrc.onended = null;
    for (const n of [this.nodes.rawSrc, this.nodes.mixSrc]) {
      try { n.stop(); } catch { /* already stopped */ }
      n.disconnect();
    }
    this.nodes.rawGain.disconnect();
    this.nodes.mixGain.disconnect();
    this.nodes = null;
  }

  pause() {
    if (!this.playing) return;
    this.offset = this.position;
    this.playing = false;
    this._stopNodes();
    this.emit();
  }

  async seek(seconds) {
    const target = Math.max(0, Math.min(this.duration, seconds));
    if (this.playing && this.currentMix) {
      try {
        const [rawBuf, mixBuf] = await Promise.all([
          loadBuffer(this.song.raw.src),
          loadBuffer(this.currentMix.src),
        ]);
        this._startNodes(rawBuf, mixBuf, target);
      } catch (err) {
        console.error(`Failed to seek "${this.song.title}":`, err);
        this.playing = false;
        this.offset = target;
        this._stopNodes();
      }
    } else {
      this.offset = target;
    }
    this.emit();
  }

  setMode(mode) {
    if (mode === this.mode) return;
    this.mode = mode;
    if (this.nodes) {
      const c = getCtx();
      const t = c.currentTime;
      const [up, down] =
        mode === "raw"
          ? [this.nodes.rawGain, this.nodes.mixGain]
          : [this.nodes.mixGain, this.nodes.rawGain];
      up.gain.cancelScheduledValues(t);
      down.gain.cancelScheduledValues(t);
      up.gain.setValueAtTime(up.gain.value, t);
      down.gain.setValueAtTime(down.gain.value, t);
      up.gain.linearRampToValueAtTime(1, t + FADE);
      down.gain.linearRampToValueAtTime(0, t + FADE);
    }
    this.emit();
  }

  async setMixIndex(i) {
    if (i === this.mixIndex) return;
    if (!this.song.mixes[i]) return;
    this.mixIndex = i;
    if (this.playing) {
      const pos = this.position;
      this.loading = true;
      this.emit();
      try {
        const [rawBuf, mixBuf] = await Promise.all([
          loadBuffer(this.song.raw.src),
          loadBuffer(this.currentMix.src),
        ]);
        this._startNodes(rawBuf, mixBuf, pos);
      } catch (err) {
        console.error(`Failed to switch mix for "${this.song.title}":`, err);
        this.playing = false;
        this.offset = pos;
        this._stopNodes();
      } finally {
        this.loading = false;
      }
    }
    this.emit();
  }

  stop() {
    this.playing = false;
    this.offset = 0;
    this._stopNodes();
    this.emit();
  }
}
