# Waveform — Music Listening Website

A lightweight, dependency-free music player web app. Dark UI with a sidebar
playlist, filters, search view, favorites (saved to `localStorage`), shuffle /
repeat, seek and volume controls, and keyboard shortcuts.

## Run it

Static site — no build step. Either open `index.html` directly, or serve it:

```bash
cd music-site
python3 -m http.server 8000
# open http://localhost:8000
```

## Files

| File         | Purpose                                            |
| ------------ | -------------------------------------------------- |
| `index.html` | Markup: sidebar, now-playing stage, player bar      |
| `styles.css` | All styling (responsive, dark theme)                |
| `tracks.js`  | Track list — edit `src` to point at your audio      |
| `app.js`     | Player logic, playlist, favorites, keyboard control |

## Add your own music

Edit `tracks.js` and point each `src` at an audio file next to the site
(e.g. `src: "audio/my-song.mp3"`) or a URL. Set `hue` (0–360) to pick the
generated cover color.

## Keyboard shortcuts

| Key             | Action                     |
| --------------- | -------------------------- |
| `Space`         | Play / pause               |
| `←` / `→`       | Seek −5s / +5s             |
| `Shift+←` / `→` | Previous / next track      |
| `↑` / `↓`       | Volume up / down           |
| `M`             | Mute toggle                |

Demo tracks are public sample MP3s by [SoundHelix](https://www.soundhelix.com/audio-examples).
