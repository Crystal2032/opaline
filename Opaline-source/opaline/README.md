# Opaline

A liquid-glass music player for Windows. React, TypeScript, Tailwind CSS 4, Framer Motion and Zustand in a frameless, transparent Tauri 2 window, with a Rust and SQLite music library.

The desktop app plays music from folders on your PC. The browser preview (`npm run dev`) plays a fictional sample catalog on a simulated clock.

## Run

```sh
npm install
npm run dev                       # browser preview with a simulated window
npm run tauri dev                 # desktop app (needs Rust + WebView2)
npm run tauri build -- --no-bundle  # single exe in src-tauri/target/release
```

## Music library (desktop)

Add folders in **Settings › Library**, or from the first-run card on Home. Opaline scans them recursively for MP3, FLAC, WAV, M4A, AAC, Ogg and Opus files, and rescans on every launch. Unchanged files are skipped. Folders on a disconnected drive keep their songs until the drive returns.

- **Metadata:** title, artist, album, album artist, track and disc number, year, genre, composer, BPM, key and duration are read with `lofty`. Untagged files use the file name as the title and the folder name as the album.
- **Artwork:** embedded covers are used first, then `cover.jpg`, `folder.jpg` or `front.jpg` beside the files. Each image is stored once, resized, in the app data folder, and a three-colour palette is measured for the ambient light.
- **Storage:** everything lives in `%APPDATA%\app.opaline.player\library.db` (SQLite): the library, plus favorites, playlists, play history, the queue, the playback position and the volume.
- **Playback:** files are streamed to WebView2's audio engine through Tauri's asset protocol, limited to the folders you added. Media keys and the Windows media overlay work through the Media Session API.

## Architecture

The UI never talks to a music source directly.

```
pages and components ──read──▶ catalog store (entities by global id)
        │                                ▲
        └──actions──▶ registry ──routes by id prefix──▶ MusicProvider
                                             ├─ LocalMusicProvider  (Rust + SQLite)
                                             └─ MockMusicProvider   (browser preview)
player store ◀──▶ playback controller ──▶ AudioEngine (<audio> or simulated clock)
```

Every id carries its provider: `local:t:42`, `mock:al:afterglow`, later `spotify:track:…`. Your own playlists and Liked Songs use `user:` ids and can hold songs from any provider.

**Adding a provider (Spotify, Apple Music, SoundCloud):** implement `MusicProvider` (`src/music/MusicProvider.ts`) with `search`, `getTrack`, `getAlbum`, `getArtist` and `play`, where `play` returns a URL the engine can stream. Then register it in `src/music/bootstrap.ts`. Nothing in the UI changes.

| Folder | Contents |
|---|---|
| `src/music` | Provider interface, registry, providers, audio engine, playback controller, saved-data store, read hooks |
| `src/stores` | Zustand: catalog, player, library (your data), scan status, UI and routing, settings |
| `src/pages` | Home, Search, Library, Album, Artist, Playlist, Settings |
| `src/components` | Glass primitives, controls, layout, player, media (artwork, track list, song menu) |
| `src/services` | Generated cover art, palette extraction, native window bridge |
| `src-tauri/src/library` | SQLite schema and queries, folder scanner, artwork cache, Tauri commands |

## Shortcuts

`Space` play/pause · `Ctrl+Left/Right` previous/next · `Alt+Left/Right` back/forward · `Ctrl+K` search · `Esc` close Now Playing or the queue. Right-click a song for Play next, Add to queue, Add to playlist, Go to album and Go to artist.
