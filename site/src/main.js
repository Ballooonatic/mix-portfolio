import { ABPlayer } from "./player.js";
import { splitTitle } from "./artists.js";

const fmtTime = (s) => {
  s = Math.max(0, Math.floor(s));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

const players = [];
/** @type {Set<() => void>} */
const activeTicks = new Set();
let rafId = 0;

function ensureTickLoop() {
  if (rafId || activeTicks.size === 0) return;
  const loop = () => {
    for (const tick of activeTicks) tick();
    rafId = activeTicks.size ? requestAnimationFrame(loop) : 0;
  };
  rafId = requestAnimationFrame(loop);
}

function drawWave(canvas, peaks, progress, mode) {
  const dpr = window.devicePixelRatio || 1;
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
    canvas.width = w * dpr;
    canvas.height = h * dpr;
  }
  const g = canvas.getContext("2d");
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, w, h);

  const n = peaks.length;
  const barW = w / n;
  const mid = h / 2;
  const playedColor = mode === "raw" ? "#8a93a6" : "#e8483f";
  const restColor = "rgba(255,255,255,0.16)";

  for (let i = 0; i < n; i++) {
    const amp = Math.max(peaks[i] / 255, 0.015);
    const bh = amp * (h * 0.92);
    g.fillStyle = i / n <= progress ? playedColor : restColor;
    g.fillRect(i * barW, mid - bh / 2, Math.max(barW * 0.65, 0.5), bh);
  }
}

function renderSong(song) {
  const card = document.createElement("article");
  card.className = "card";

  const hasMultipleMixes = song.mixes.length > 1;
  const defaultMix = song.mixes.length - 1;
  const parts = splitTitle(song.title);
  const titleHtml = parts
    ? `${parts.name} <span class="title-sep">—</span> ${parts.track}`
    : song.title;
  const linksHtml = parts?.linksHtml
    ? `<div class="artist-links" role="group" aria-label="Find ${parts.name}">${parts.linksHtml}</div>`
    : "";
  card.innerHTML = `
    <div class="card-head">
      <button class="play-btn" aria-label="Play">
        <svg class="icon-play" viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>
        <svg class="icon-pause" viewBox="0 0 24 24"><path d="M6 5h4v14H6zM14 5h4v14h-4z"/></svg>
        <span class="spinner"></span>
      </button>
      <div class="card-title">
        <h2>${titleHtml}</h2>
        <div class="card-meta">
          <span class="time"><span class="time-cur">0:00</span> / ${fmtTime(song.duration)}</span>
          ${linksHtml}
        </div>
      </div>
      <div class="ab-toggle" role="group" aria-label="Raw or mixed">
        <button type="button" class="ab-btn ab-raw" data-mode="raw" aria-pressed="false">RAW</button>
        <button type="button" class="ab-btn ab-mix is-active" data-mode="mix" aria-pressed="true">MIX</button>
      </div>
    </div>
    <div class="wave-wrap"><canvas class="wave" role="slider" tabindex="0" aria-label="Seek" aria-valuemin="0" aria-valuemax="${Math.floor(song.duration)}" aria-valuenow="0"></canvas></div>
    ${
      hasMultipleMixes
        ? `<div class="versions" role="group" aria-label="Mix version">
             <span class="versions-label">mix version</span>
             ${song.mixes
               .map(
                 (m, i) =>
                   `<button type="button" class="version-pill${i === defaultMix ? " is-active" : ""}" data-mix="${i}" aria-pressed="${i === defaultMix}">${m.label}</button>`
               )
               .join("")}
           </div>`
        : ""
    }
  `;

  const playBtn = card.querySelector(".play-btn");
  const timeCur = card.querySelector(".time-cur");
  const canvas = card.querySelector(".wave");
  const abBtns = [...card.querySelectorAll(".ab-btn")];
  const pills = [...card.querySelectorAll(".version-pill")];

  let state = { playing: false, loading: false, mode: "mix", mixIndex: defaultMix, position: 0 };

  const peaksFor = () => (state.mode === "raw" ? song.raw : song.mixes[state.mixIndex]).peaks;
  const redraw = () => drawWave(canvas, peaksFor(), state.position / song.duration, state.mode);

  const tickWhilePlaying = () => {
    timeCur.textContent = fmtTime(player.position);
    canvas.setAttribute("aria-valuenow", String(Math.floor(player.position)));
    drawWave(canvas, peaksFor(), player.position / song.duration, state.mode);
  };

  const player = new ABPlayer(song, (s) => {
    state = s;
    playBtn.classList.toggle("is-playing", s.playing);
    playBtn.classList.toggle("is-loading", s.loading);
    playBtn.setAttribute("aria-label", s.playing ? "Pause" : "Play");
    card.classList.toggle("is-active", s.playing);
    card.classList.toggle("mode-raw", s.mode === "raw");
    abBtns.forEach((b) => {
      const active = b.dataset.mode === s.mode;
      b.classList.toggle("is-active", active);
      b.setAttribute("aria-pressed", String(active));
    });
    pills.forEach((p) => {
      const active = Number(p.dataset.mix) === s.mixIndex;
      p.classList.toggle("is-active", active);
      p.setAttribute("aria-pressed", String(active));
    });
    timeCur.textContent = fmtTime(s.position);
    canvas.setAttribute("aria-valuenow", String(Math.floor(s.position)));
    redraw();

    if (s.playing) {
      activeTicks.add(tickWhilePlaying);
      ensureTickLoop();
    } else {
      activeTicks.delete(tickWhilePlaying);
    }
  });
  players.push(player);

  playBtn.addEventListener("click", () => {
    if (state.playing) {
      player.pause();
    } else {
      for (const p of players) if (p !== player) p.pause();
      player.play();
    }
  });

  abBtns.forEach((b) => b.addEventListener("click", () => player.setMode(b.dataset.mode)));
  pills.forEach((p) => p.addEventListener("click", () => player.setMixIndex(Number(p.dataset.mix))));

  const seekFromClientX = (clientX) => {
    const rect = canvas.getBoundingClientRect();
    player.seek(((clientX - rect.left) / rect.width) * song.duration);
  };

  canvas.addEventListener("click", (e) => seekFromClientX(e.clientX));
  canvas.addEventListener("keydown", (e) => {
    const step = e.shiftKey ? 10 : 5;
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      player.seek(player.position - step);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      player.seek(player.position + step);
    } else if (e.key === "Home") {
      e.preventDefault();
      player.seek(0);
    } else if (e.key === "End") {
      e.preventDefault();
      player.seek(song.duration);
    }
  });

  new ResizeObserver(redraw).observe(canvas);

  return card;
}

async function init() {
  const res = await fetch("/songs.json");
  if (!res.ok) throw new Error(`Failed to load songs.json (${res.status})`);
  const { songs } = await res.json();
  const mount = document.querySelector("#songs");
  for (const song of songs) {
    if (!song.mixes?.length) {
      console.warn(`Skipping "${song.title}": no mix versions`);
      continue;
    }
    mount.appendChild(renderSong(song));
  }
}

init().catch((err) => {
  console.error(err);
  const mount = document.querySelector("#songs");
  if (mount) mount.textContent = "Could not load mixes. Try refreshing.";
});
