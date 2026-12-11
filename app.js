const audio = document.getElementById("audio");
const trackListEl = document.getElementById("track-list");
const playlistCountEl = document.getElementById("playlist-count");
const viewTitleEl = document.getElementById("view-title");
const searchInputEl = document.getElementById("search-input");

const coverEl = document.getElementById("cover");
const coverArtEl = coverEl.querySelector(".cover-art");
const miniCoverEl = document.getElementById("mini-cover");

const npEyebrowEl = document.getElementById("np-eyebrow");
const npTitleEl = document.getElementById("np-title");
const npArtistEl = document.getElementById("np-artist");
const npGenreEl = document.getElementById("np-genre");
const npDurationEl = document.getElementById("np-duration");

const miniTitleEl = document.getElementById("mini-title");
const miniArtistEl = document.getElementById("mini-artist");

const playBtn = document.getElementById("btn-play");
const iconPlay = document.getElementById("icon-play");
const iconPause = document.getElementById("icon-pause");
const prevBtn = document.getElementById("btn-prev");
const nextBtn = document.getElementById("btn-next");
const favBtn = document.getElementById("btn-fav");
const shuffleBtn = document.getElementById("btn-shuffle");
const repeatBtn = document.getElementById("btn-repeat");

const seekEl = document.getElementById("seek");
const volumeEl = document.getElementById("volume");
const timeElapsedEl = document.getElementById("time-elapsed");
const timeTotalEl = document.getElementById("time-total");
const toastEl = document.getElementById("toast");
const lyricsBtn = document.getElementById("btn-lyrics");
const lyricsPane = document.getElementById("lyrics-pane");
const lyricsScroller = document.getElementById("lyrics-scroller");
const viewEyebrowEl = document.getElementById("view-eyebrow");
const themeBtn = document.getElementById("btn-theme");
const addLocalBtn = document.getElementById("btn-add-local");
const localInput = document.getElementById("local-input");
const dropOverlay = document.getElementById("drop-overlay");

const VOLUME_KEY = "waveform:volume";
const FAV_KEY = "waveform:favorites";

let queue = [...TRACKS];
let currentIndex = -1;
let isPlaying = false;
let shuffle = false;
let repeat = false;
let history = [];
let view = "library";
let filter = "all";
let query = "";
let favorites = new Set(loadFavorites());
let toastTimer = null;
let lyricsVisible = false;
let currentLyrics = [];
let activeLyric = -1;
let themePref = null;
const THEME_KEY = "waveform:theme";
const systemDark = window.matchMedia("(prefers-color-scheme: dark)");

/* ---------- helpers ---------- */

function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

function coverGradient(hue) {
  return `
    radial-gradient(circle at 28% 24%, hsl(${hue} 90% 62% / 0.95) 0%, transparent 55%),
    radial-gradient(circle at 76% 78%, hsl(${(hue + 70) % 360} 85% 55% / 0.9) 0%, transparent 52%),
    linear-gradient(150deg, hsl(${hue} 45% 22%), hsl(${(hue + 40) % 360} 55% 12%))`;
}

function parseLrc(text) {
  if (!text) return [];
  const lines = [];
  for (const raw of text.split("\n")) {
    const matches = [...raw.matchAll(/\[(\d{1,2}):(\d{1,2})(?:[.:](\d{1,3}))?\]/g)];
    if (matches.length === 0) continue;
    const content = raw.replace(/\[[^\]]*\]/g, "").trim();
    if (!content) continue;
    for (const m of matches) {
      const min = parseInt(m[1], 10);
      const sec = parseInt(m[2], 10);
      const frac = m[3] ? parseInt(m[3].padEnd(3, "0"), 10) / 1000 : 0;
      lines.push({ time: min * 60 + sec + frac, text: content });
    }
  }
  return lines.sort((a, b) => a.time - b.time);
}

function renderLyrics() {
  const track = TRACKS[currentIndex];
  currentLyrics = track ? parseLrc(LYRICS[track.title]) : [];
  activeLyric = -1;
  lyricsScroller.innerHTML = "";
  lyricsPane.classList.toggle("empty", currentLyrics.length === 0);

  if (currentLyrics.length === 0) {
    const p = document.createElement("p");
    p.className = "lyrics-line";
    p.textContent = "No lyrics available for this track";
    lyricsScroller.appendChild(p);
    return;
  }

  currentLyrics.forEach((line) => {
    const p = document.createElement("p");
    p.className = "lyrics-line";
    p.textContent = line.text;
    p.addEventListener("click", () => {
      audio.currentTime = line.time;
      updateLyrics();
      if (audio.paused) audio.play().catch(() => {});
    });
    lyricsScroller.appendChild(p);
  });
  updateLyrics();
}

function updateLyrics() {
  if (currentLyrics.length === 0) return;
  const t = audio.currentTime + 0.25;
  let idx = -1;
  for (let i = 0; i < currentLyrics.length; i++) {
    if (currentLyrics[i].time <= t) idx = i;
    else break;
  }
  if (idx === activeLyric) return;
  activeLyric = idx;
  const nodes = lyricsScroller.children;
  for (let i = 0; i < nodes.length; i++) {
    nodes[i].classList.toggle("active", i === idx);
    nodes[i].classList.toggle("past", i < idx);
  }
  if (nodes[idx]) {
    nodes[idx].scrollIntoView({ behavior: "smooth", block: "center" });
  }
}

function toggleLyrics(force) {
  lyricsVisible = force !== undefined ? force : !lyricsVisible;
  document.body.classList.toggle("lyrics-open", lyricsVisible);
  lyricsBtn.setAttribute("aria-pressed", String(lyricsVisible));
  lyricsBtn.title = lyricsVisible ? "Hide lyrics" : "Lyrics";
  if (lyricsVisible) renderLyrics();
}

function titleFromFilename(name) {
  return name.replace(/\.[^.]+$/, "").replace(/_+/g, " ").trim() || "Untitled";
}

function hueFromString(text) {
  let h = 0;
  for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return h;
}

function isAudioFile(file) {
  return (
    file.type.startsWith("audio/") ||
    /\.(mp3|m4a|aac|wav|flac|ogg|oga|opus|webm)$/i.test(file.name)
  );
}

function addLocalFiles(files) {
  const audioFiles = [];
  const lrcFiles = [];
  for (const file of files) {
    if (/\.lrc$/i.test(file.name)) lrcFiles.push(file);
    else if (isAudioFile(file)) audioFiles.push(file);
  }
  if (audioFiles.length === 0 && lrcFiles.length === 0) {
    showToast("No audio files found");
    return;
  }

  const added = [];
  for (const file of audioFiles) {
    const title = titleFromFilename(file.name);
    const track = {
      title,
      artist: "Local file",
      genre: "Local",
      src: URL.createObjectURL(file),
      hue: hueFromString(title.toLowerCase()),
      local: true,
    };
    TRACKS.push(track);
    added.push(track);
  }

  for (const file of lrcFiles) {
    const base = titleFromFilename(file.name).toLowerCase();
    const match =
      added.find((t) => t.title.toLowerCase() === base) ||
      TRACKS.find((t) => t.title.toLowerCase() === base);
    if (!match) continue;
    file.text().then((text) => {
      LYRICS[match.title] = text;
      if (lyricsVisible && TRACKS[currentIndex] === match) renderLyrics();
    });
  }

  for (const track of added) {
    const probe = new Audio(track.src);
    probe.preload = "metadata";
    probe.addEventListener("loadedmetadata", () => {
      track.duration = probe.duration;
      renderList();
    });
  }

  rebuildQueue();
  renderList(true);
  showToast(
    `Added ${added.length} song${added.length === 1 ? "" : "s"}` +
      (lrcFiles.length ? ` · ${lrcFiles.length} lyric file${lrcFiles.length === 1 ? "" : "s"}` : "")
  );
}

addLocalBtn.addEventListener("click", () => localInput.click());

localInput.addEventListener("change", () => {
  if (localInput.files.length > 0) addLocalFiles(localInput.files);
  localInput.value = "";
});

document.addEventListener("dragover", (e) => {
  e.preventDefault();
  document.body.classList.add("dragging");
});

document.addEventListener("dragleave", (e) => {
  if (!e.relatedTarget) document.body.classList.remove("dragging");
});

document.addEventListener("drop", (e) => {
  e.preventDefault();
  document.body.classList.remove("dragging");
  if (e.dataTransfer && e.dataTransfer.files.length > 0) {
    addLocalFiles(e.dataTransfer.files);
  }
});

function applyTheme() {
  const dark = themePref === "dark" || (themePref === null && systemDark.matches);
  document.documentElement.classList.toggle("theme-dark", dark);
  themeBtn.title = dark ? "Switch to light mode" : "Switch to dark mode";
}

themeBtn.addEventListener("click", () => {
  const dark = document.documentElement.classList.contains("theme-dark");
  themePref = dark ? "light" : "dark";
  try {
    localStorage.setItem(THEME_KEY, themePref);
  } catch {
    /* private mode */
  }
  applyTheme();
  showToast(themePref === "dark" ? "Dark mode on" : "Dark mode off");
});

systemDark.addEventListener("change", () => {
  if (themePref === null) applyTheme();
});

function loadFavorites() {
  try {
    return JSON.parse(localStorage.getItem(FAV_KEY)) || [];
  } catch {
    return [];
  }
}

function saveFavorites() {
  try {
    localStorage.setItem(FAV_KEY, JSON.stringify([...favorites]));
  } catch {
    /* private mode */
  }
}

function showToast(message) {
  toastEl.textContent = message;
  toastEl.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.hidden = true;
  }, 1800);
}

function visibleTracks() {
  let list = TRACKS;
  if (view === "favorites") list = list.filter((t) => favorites.has(t.title));
  if (filter !== "all") list = list.filter((t) => t.genre === filter);
  if (query) {
    const q = query.toLowerCase();
    list = list.filter(
      (t) => t.title.toLowerCase().includes(q) || t.artist.toLowerCase().includes(q)
    );
  }
  return list;
}

/* ---------- rendering ---------- */

function renderList(animate = false) {
  const list = visibleTracks();
  trackListEl.innerHTML = "";

  playlistCountEl.textContent = `${list.length} track${list.length === 1 ? "" : "s"}`;

  if (list.length === 0) {
    const empty = document.createElement("li");
    empty.className = "track-item";
    empty.style.cursor = "default";
    empty.innerHTML =
      '<span class="track-info"><span class="track-name">No tracks here yet</span>' +
      '<span class="track-artist">Try another filter or search</span></span>';
    trackListEl.appendChild(empty);
    return;
  }

  list.forEach((track) => {
    const index = TRACKS.indexOf(track);
    const li = document.createElement("li");
    const btn = document.createElement("button");
    btn.className = "track-item" + (index === currentIndex ? " playing" : "");
    btn.setAttribute("aria-label", `Play ${track.title} by ${track.artist}`);

    const thumb = document.createElement("div");
    thumb.className = "track-thumb";
    thumb.style.background = coverGradient(track.hue);
    thumb.innerHTML = `<span class="bars" aria-hidden="true"><i style="height:40%"></i><i style="height:70%"></i><i style="height:55%"></i></span>`;

    const info = document.createElement("span");
    info.className = "track-info";
    const name = document.createElement("span");
    name.className = "track-name";
    name.textContent = (favorites.has(track.title) ? "♥ " : "") + track.title;
    const artist = document.createElement("span");
    artist.className = "track-artist";
    artist.textContent = `${track.artist} · ${track.genre}`;
    info.append(name, artist);

    const len = document.createElement("span");
    len.className = "track-len";
    len.textContent = track.duration ? formatTime(track.duration) : "";

    btn.append(thumb, info, len);
    btn.addEventListener("click", () => playTrack(index));
    li.appendChild(btn);
    trackListEl.appendChild(li);
  });

  if (animate) {
    trackListEl.classList.add("animate");
    [...trackListEl.children].forEach((el, i) => {
      el.style.animationDelay = `${Math.min(i * 30, 300)}ms`;
    });
    clearTimeout(renderList._t);
    renderList._t = setTimeout(() => trackListEl.classList.remove("animate"), 800);
  }
}

function renderNowPlaying() {
  const track = TRACKS[currentIndex];
  if (!track) {
    npTitleEl.textContent = "—";
    npArtistEl.textContent = "—";
    npGenreEl.textContent = "—";
    npDurationEl.textContent = "0:00";
    miniTitleEl.textContent = "Nothing playing";
    miniArtistEl.textContent = "";
    miniCoverEl.style.background = "var(--panel-2)";
    coverArtEl.style.background = "var(--panel-2)";
    return;
  }

  document.title = `${track.title} · Waveform`;
  npEyebrowEl.textContent = isPlaying ? "Now playing" : "Paused";
  npTitleEl.textContent = track.title;
  npArtistEl.textContent = track.artist;
  npGenreEl.textContent = track.genre;

  const gradient = coverGradient(track.hue);
  coverArtEl.style.background = gradient;
  miniCoverEl.style.background = gradient;

  miniTitleEl.textContent = track.title;
  miniArtistEl.textContent = `${track.artist} · ${track.genre}`;

  favBtn.classList.toggle("active", favorites.has(track.title));
  favBtn.title = favorites.has(track.title) ? "Remove from favorites" : "Add to favorites";
}

function setPlayingUI(playing) {
  isPlaying = playing;
  iconPlay.hidden = playing;
  iconPause.hidden = !playing;
  coverEl.classList.toggle("playing", playing);
  playBtn.title = playing ? "Pause" : "Play";
  renderNowPlaying();
}

function updateSliderFill(input) {
  const min = Number(input.min) || 0;
  const max = Number(input.max) || 100;
  const pct = ((Number(input.value) - min) / (max - min)) * 100;
  input.style.setProperty("--fill", `${pct}%`);
}

/* ---------- playback ---------- */

function playTrack(index, addToHistory = true) {
  if (index < 0 || index >= TRACKS.length) return;
  if (currentIndex >= 0 && addToHistory && index !== currentIndex) {
    history.push(currentIndex);
    if (history.length > 50) history.shift();
  }
  currentIndex = index;
  const track = TRACKS[index];
  audio.src = track.src;
  audio.volume = Number(volumeEl.value) / 100;
  audio
    .play()
    .then(() => setPlayingUI(true))
    .catch(() => {
      setPlayingUI(false);
      showToast("Playback blocked — press play to start");
    });
  renderList();
  renderNowPlaying();
  if (lyricsVisible) renderLyrics();
}

function togglePlay() {
  if (currentIndex === -1) {
    playFirstVisible();
    return;
  }
  if (audio.paused) {
    audio.play().catch(() => showToast("Playback unavailable"));
  } else {
    audio.pause();
  }
}

function playNext() {
  if (queue.length === 0) return;
  if (shuffle) {
    if (queue.length === 1) return playTrack(TRACKS.indexOf(queue[0]));
    let next;
    do {
      next = queue[Math.floor(Math.random() * queue.length)];
    } while (TRACKS.indexOf(next) === currentIndex);
    playTrack(TRACKS.indexOf(next));
    return;
  }
  const pos = queue.indexOf(TRACKS[currentIndex]);
  const nextTrack = queue[(pos + 1) % queue.length];
  playTrack(TRACKS.indexOf(nextTrack));
}

function playPrev() {
  if (history.length > 0) {
    playTrack(history.pop(), false);
    return;
  }
  if (queue.length === 0) return;
  const pos = queue.indexOf(TRACKS[currentIndex]);
  const prevTrack = queue[(pos - 1 + queue.length) % queue.length];
  playTrack(TRACKS.indexOf(prevTrack), false);
}

function playFirstVisible() {
  const list = visibleTracks();
  if (list.length > 0) playTrack(TRACKS.indexOf(list[0]));
}

function rebuildQueue() {
  const list = visibleTracks();
  queue = list.length > 0 ? list : [...TRACKS];
  const pos = queue.indexOf(TRACKS[currentIndex]);
  if (pos === -1) {
    queue = [...TRACKS];
  }
}

/* ---------- events ---------- */

playBtn.addEventListener("click", togglePlay);
nextBtn.addEventListener("click", playNext);
prevBtn.addEventListener("click", playPrev);

shuffleBtn.addEventListener("click", () => {
  shuffle = !shuffle;
  shuffleBtn.setAttribute("aria-pressed", String(shuffle));
  showToast(shuffle ? "Shuffle on" : "Shuffle off");
});

repeatBtn.addEventListener("click", () => {
  repeat = !repeat;
  repeatBtn.setAttribute("aria-pressed", String(repeat));
  showToast(repeat ? "Repeat on" : "Repeat off");
});

lyricsBtn.addEventListener("click", () => {
  toggleLyrics();
});

favBtn.addEventListener("click", () => {
  if (currentIndex === -1) return;
  const title = TRACKS[currentIndex].title;
  if (favorites.has(title)) {
    favorites.delete(title);
    showToast("Removed from favorites");
  } else {
    favorites.add(title);
    showToast("Added to favorites");
  }
  saveFavorites();
  renderNowPlaying();
  renderList();
});

audio.addEventListener("play", () => setPlayingUI(true));
audio.addEventListener("pause", () => setPlayingUI(false));

audio.addEventListener("loadedmetadata", () => {
  TRACKS[currentIndex].duration = audio.duration;
  timeTotalEl.textContent = formatTime(audio.duration);
  npDurationEl.textContent = formatTime(audio.duration);
  renderList();
});

audio.addEventListener("timeupdate", () => {
  if (!Number.isFinite(audio.duration) || audio.duration === 0) return;
  const pct = (audio.currentTime / audio.duration) * 100;
  if (document.activeElement !== seekEl) {
    seekEl.value = pct;
    updateSliderFill(seekEl);
  }
  timeElapsedEl.textContent = formatTime(audio.currentTime);
  updateLyrics();
});

audio.addEventListener("ended", () => {
  if (repeat) {
    audio.currentTime = 0;
    audio.play();
  } else {
    playNext();
  }
});

audio.addEventListener("error", () => {
  if (currentIndex !== -1) {
    showToast(`Could not load "${TRACKS[currentIndex].title}"`);
    setPlayingUI(false);
  }
});

seekEl.addEventListener("input", () => {
  updateSliderFill(seekEl);
  if (Number.isFinite(audio.duration)) {
    audio.currentTime = (Number(seekEl.value) / 100) * audio.duration;
    activeLyric = -1;
    updateLyrics();
  }
});

volumeEl.addEventListener("input", () => {
  audio.volume = Number(volumeEl.value) / 100;
  updateSliderFill(volumeEl);
  try {
    localStorage.setItem(VOLUME_KEY, volumeEl.value);
  } catch {
    /* private mode */
  }
});

document.querySelectorAll(".nav-item").forEach((btn) => {
  btn.addEventListener("click", () => {
    document
      .querySelectorAll(".nav-item")
      .forEach((b) => b.classList.toggle("active", b === btn));
    view = btn.dataset.view;
    viewTitleEl.textContent =
      view === "library" ? "Music" : view === "favorites" ? "Favorites" : "Search";
    viewEyebrowEl.textContent =
      view === "library" ? "Listen Now" : view === "search" ? "Search" : "Library";
    searchInputEl.hidden = view !== "search";
    if (view === "search") {
      searchInputEl.focus();
    } else {
      query = "";
      searchInputEl.value = "";
    }
    rebuildQueue();
    renderList(true);
  });
});

document.querySelectorAll(".chip").forEach((chip) => {
  chip.addEventListener("click", () => {
    document
      .querySelectorAll(".chip")
      .forEach((c) => c.classList.toggle("active", c === chip));
    filter = chip.dataset.filter;
    rebuildQueue();
    renderList(true);
  });
});

searchInputEl.addEventListener("input", () => {
  query = searchInputEl.value.trim();
  rebuildQueue();
  renderList(true);
});

document.addEventListener("keydown", (e) => {
  const tag = document.activeElement.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA") return;
  switch (e.key) {
    case " ":
      e.preventDefault();
      togglePlay();
      break;
    case "ArrowRight":
      if (e.shiftKey) playNext();
      else audio.currentTime = Math.min(audio.currentTime + 5, audio.duration || 0);
      break;
    case "ArrowLeft":
      if (e.shiftKey) playPrev();
      else audio.currentTime = Math.max(audio.currentTime - 5, 0);
      break;
    case "ArrowUp":
      e.preventDefault();
      volumeEl.value = Math.min(100, Number(volumeEl.value) + 5);
      volumeEl.dispatchEvent(new Event("input"));
      break;
    case "ArrowDown":
      e.preventDefault();
      volumeEl.value = Math.max(0, Number(volumeEl.value) - 5);
      volumeEl.dispatchEvent(new Event("input"));
      break;
    case "m":
      audio.muted = !audio.muted;
      showToast(audio.muted ? "Muted" : "Unmuted");
      break;
    case "l":
      toggleLyrics();
      break;
  }
});

/* ---------- init ---------- */

(function init() {
  try {
    themePref = localStorage.getItem(THEME_KEY);
  } catch {
    /* private mode */
  }
  applyTheme();

  let savedVolume = "80";
  try {
    savedVolume = localStorage.getItem(VOLUME_KEY) || "80";
  } catch {
    /* private mode */
  }
  volumeEl.value = savedVolume;
  audio.volume = Number(savedVolume) / 100;
  updateSliderFill(volumeEl);
  updateSliderFill(seekEl);

  TRACKS.forEach((t, i) => {
    const probe = new Audio();
    probe.preload = "metadata";
    probe.src = t.src;
    probe.addEventListener("loadedmetadata", () => {
      t.duration = probe.duration;
      renderList();
    });
  });

  renderNowPlaying();
  renderList();
})();
