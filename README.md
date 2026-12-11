# Music

A music listening website styled after Apple Music — light, translucent UI with a
red accent — featuring synced lyrics in LRC format.

## Run it

Static site — no build step. Either open `index.html` directly, or serve it:

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

On GitHub, enable **Settings → Pages** (deploy from `main`) for a hosted version.

## Features

- Apple Music–style UI: translucent sidebar, Listen Now / Search / Favorites views
- Dark mode: moon button in the player bar; follows the system preference by
  default, manual choice saved to `localStorage`, smooth cross-fade, no flash
  of the wrong theme on load
- Synced lyrics: tap the speech-bubble button (or press `L`) for an Apple-style
  karaoke view — lines highlight in time with the song and are clickable to seek
- Play/pause, next/prev with history, shuffle, repeat, seek, persisted volume
- **Your own local files**: tap **+** next to Library (or drag & drop anywhere)
  to add songs from your laptop — MP3, M4A, WAV, FLAC, OGG and more. Drop
  matching `.lrc` files (same file name) and their lyrics load automatically.
  Local songs live for the browser session; refresh re-adds them.
- Genre filter segments, search, favorites saved to `localStorage`
- Keyboard shortcuts: `Space` play/pause, `←`/`→` seek ±5s, `Shift+←`/`→`
  prev/next track, `↑`/`↓` volume, `M` mute, `L` lyrics

## Files

| File         | Purpose                                             |
| ------------ | --------------------------------------------------- |
| `index.html` | Markup: sidebar, now-playing stage, lyrics, player   |
| `styles.css` | All styling (Apple Music look, dark mode, responsive)      |
| `tracks.js`  | Track list — edit `src` to point at your audio       |
| `lyrics.js`  | Synced lyrics in LRC format, keyed by track title    |
| `app.js`     | Player logic, lyrics sync, favorites, keyboard       |

## Add your own music and lyrics

Point each `src` in `tracks.js` at an audio file next to the site
(e.g. `src: "audio/my-song.mp3"`) or a URL. Then add an entry to `lyrics.js`
keyed by the exact track title, using standard LRC timestamps:

```js
const LYRICS = {
  "My Song": `[00:12.00] First line
[00:18.50] Second line`,
};
```

Demo tracks are public sample MP3s by [SoundHelix](https://www.soundhelix.com/audio-examples);
their lyrics are original placeholder lines.
