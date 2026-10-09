// Recursive folder scan. Unchanged files (same size and modified time) are
// skipped, so a rescan of a large library only reads what changed. Tags are
// read in parallel; rows are written in small transactions so the UI can keep
// reading the library while a scan runs.

use std::collections::{HashMap, HashSet};
use std::path::{Path, PathBuf};
use std::time::UNIX_EPOCH;

use lofty::file::FileType;
use lofty::picture::PictureType;
use lofty::prelude::*;
use lofty::tag::ItemKey;
use rayon::prelude::*;
use rusqlite::{params, Connection, Transaction};
use serde::Serialize;
use tauri::{AppHandle, Emitter};
use walkdir::WalkDir;

use super::artwork::CoverCache;
use super::{db, Result};

pub const AUDIO_EXTS: [&str; 7] = ["mp3", "flac", "wav", "m4a", "aac", "ogg", "opus"];
pub const EVENT: &str = "library://scan";
const CHUNK: usize = 48;

#[derive(Serialize, Clone, Default)]
#[serde(rename_all = "camelCase")]
pub struct Progress {
    pub phase: &'static str,
    pub done: usize,
    pub total: usize,
    pub added: usize,
    pub updated: usize,
    pub removed: usize,
    pub current: Option<String>,
    pub error: Option<String>,
}

struct Found {
    path: PathBuf,
    folder_id: i64,
    mtime: i64,
    size: i64,
    existing: bool,
}

#[derive(Default)]
struct Parsed {
    path: String,
    folder_id: i64,
    mtime: i64,
    size: i64,
    title: String,
    artist: String,
    album: String,
    album_artist: Option<String>,
    track_no: Option<i64>,
    disc_no: Option<i64>,
    year: Option<i64>,
    genre: Option<String>,
    duration: f64,
    codec: Option<String>,
    sample_rate: Option<i64>,
    bit_depth: Option<i64>,
    bitrate: Option<i64>,
    bpm: Option<i64>,
    music_key: Option<String>,
    composer: Option<String>,
    cover: Option<String>,
}

pub fn scan(app: &AppHandle, db_path: &Path, covers_dir: &Path) -> Result<Progress> {
    let mut conn = db::open(db_path)?;
    let mut progress = Progress { phase: "discovering", ..Default::default() };
    let _ = app.emit(EVENT, &progress);

    // What is on disk now.
    let folders = db::folders(&conn)?;
    let existing: HashMap<String, (i64, i64, i64, Option<i64>)> = conn
        .prepare("SELECT path, id, mtime, size, folder_id FROM tracks")?
        .query_map([], |r| Ok((r.get::<_, String>(0)?.to_lowercase(), (r.get(1)?, r.get(2)?, r.get(3)?, r.get(4)?))))?
        .collect::<std::result::Result<_, _>>()?;

    let mut seen: HashSet<String> = HashSet::new();
    let mut todo: Vec<Found> = Vec::new();
    let mut available: HashSet<i64> = HashSet::new();
    for folder in &folders {
        // An unplugged drive keeps its songs in the library until it comes back.
        if !folder.available {
            continue;
        }
        available.insert(folder.id);
        for entry in WalkDir::new(&folder.path).follow_links(true).into_iter().filter_map(|e| e.ok()) {
            if !entry.file_type().is_file() {
                continue;
            }
            let path = entry.path();
            let ext = path.extension().map(|e| e.to_string_lossy().to_lowercase()).unwrap_or_default();
            if !AUDIO_EXTS.contains(&ext.as_str()) {
                continue;
            }
            let key = path.to_string_lossy().to_lowercase();
            if !seen.insert(key.clone()) {
                continue;
            }
            let Ok(meta) = entry.metadata() else { continue };
            let mtime = meta.modified().ok().and_then(|t| t.duration_since(UNIX_EPOCH).ok()).map_or(0, |d| d.as_secs() as i64);
            let size = meta.len() as i64;
            match existing.get(&key) {
                Some(&(_, m, s, _)) if m == mtime && s == size => {}
                hit => todo.push(Found { path: path.to_path_buf(), folder_id: folder.id, mtime, size, existing: hit.is_some() }),
            }
        }
    }

    let mut gone: Vec<i64> = existing
        .iter()
        .filter(|(path, (_, _, _, folder))| !seen.contains(*path) && folder.map_or(true, |f| available.contains(&f)))
        .map(|(_, (id, ..))| *id)
        .collect();

    // Read tags.
    let known: HashMap<String, String> = conn
        .prepare("SELECT hash, palette FROM covers")?
        .query_map([], |r| Ok((r.get(0)?, r.get(1)?)))?
        .collect::<std::result::Result<_, _>>()?;
    let covers = CoverCache::new(covers_dir.to_path_buf(), known);
    let mut artists: HashMap<String, i64> = HashMap::new();
    let mut albums: HashMap<(String, i64), i64> = HashMap::new();

    progress.phase = "reading";
    progress.total = todo.len();
    let _ = app.emit(EVENT, &progress);

    for chunk in todo.chunks(CHUNK) {
        let parsed: Vec<Parsed> = chunk.par_iter().filter_map(|f| parse(f, &covers)).collect();
        // A known file that can no longer be read leaves the library.
        if parsed.len() < chunk.len() {
            let ok: HashSet<String> = parsed.iter().map(|p| p.path.to_lowercase()).collect();
            for f in chunk.iter().filter(|f| f.existing) {
                let key = f.path.to_string_lossy().to_lowercase();
                if !ok.contains(&key) {
                    gone.extend(existing.get(&key).map(|e| e.0));
                }
            }
        }
        let tx = conn.transaction()?;
        for (hash, palette) in covers.take_fresh() {
            tx.execute("INSERT OR REPLACE INTO covers(hash, palette) VALUES (?1, ?2)", params![hash, palette])?;
        }
        for p in &parsed {
            write_track(&tx, p, &mut artists, &mut albums)?;
        }
        tx.commit()?;

        for f in chunk {
            if f.existing {
                progress.updated += 1;
            } else {
                progress.added += 1;
            }
        }
        progress.done += chunk.len();
        progress.current = chunk.last().map(|f| f.path.to_string_lossy().into_owned());
        let _ = app.emit(EVENT, &progress);
    }

    // Tidy up.
    progress.phase = "finishing";
    progress.current = None;
    let _ = app.emit(EVENT, &progress);
    {
        let tx = conn.transaction()?;
        for id in &gone {
            tx.execute("DELETE FROM tracks WHERE id = ?1", [id])?;
        }
        progress.removed = gone.len();
        merge_split_albums(&tx)?;
        finish_albums(&tx)?;
        db::prune(&tx)?;
        tx.commit()?;
    }

    progress.phase = "done";
    Ok(progress)
}

/// Songs in one folder with the same album title are one album, even when
/// only some of them name an album artist (WAV files rarely do).
fn merge_split_albums(conn: &Connection) -> Result<()> {
    let rows: Vec<(i64, String, i64, String, String)> = conn
        .prepare("SELECT t.id, t.path, t.album_id, al.title, ar.name FROM tracks t JOIN albums al ON al.id = t.album_id JOIN artists ar ON ar.id = al.artist_id")?
        .query_map([], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?, r.get(4)?)))?
        .collect::<std::result::Result<_, _>>()?;

    // (folder, album title) -> album id -> (song count, album artist)
    let mut groups: HashMap<(String, String), HashMap<i64, (usize, String)>> = HashMap::new();
    let mut members: HashMap<(String, String), Vec<(i64, i64)>> = HashMap::new();
    for (track, path, album, title, artist) in rows {
        let dir = Path::new(&path).parent().map(|d| d.to_string_lossy().to_lowercase()).unwrap_or_default();
        let key = (dir, title.to_lowercase());
        groups.entry(key.clone()).or_default().entry(album).or_insert((0, artist)).0 += 1;
        members.entry(key).or_default().push((track, album));
    }

    let mut update = conn.prepare("UPDATE tracks SET album_id = ?2 WHERE id = ?1")?;
    for (key, albums) in groups {
        if albums.len() < 2 {
            continue;
        }
        // Most songs wins; a named album artist beats "Unknown Artist".
        let (&keep, _) = albums
            .iter()
            .max_by_key(|(id, (count, artist))| (*count, artist != "Unknown Artist", -**id))
            .unwrap();
        for (track, album) in &members[&key] {
            if *album != keep {
                update.execute(params![track, keep])?;
            }
        }
    }
    Ok(())
}

/// Album cover, year and genre come from the album's own tracks.
fn finish_albums(conn: &Connection) -> Result<()> {
    conn.execute_batch(
        "UPDATE albums SET
           cover = (SELECT t.cover FROM tracks t WHERE t.album_id = albums.id AND t.cover IS NOT NULL
                    GROUP BY t.cover ORDER BY count(*) DESC LIMIT 1),
           year  = (SELECT max(t.year) FROM tracks t WHERE t.album_id = albums.id),
           genre = (SELECT t.genre FROM tracks t WHERE t.album_id = albums.id AND t.genre IS NOT NULL
                    GROUP BY t.genre ORDER BY count(*) DESC LIMIT 1);",
    )?;
    Ok(())
}

fn artist_id(tx: &Transaction, name: &str, cache: &mut HashMap<String, i64>) -> Result<i64> {
    let key = name.to_lowercase();
    if let Some(id) = cache.get(&key) {
        return Ok(*id);
    }
    tx.execute("INSERT INTO artists(name) VALUES (?1) ON CONFLICT(name) DO NOTHING", [name])?;
    let id: i64 = tx.query_row("SELECT id FROM artists WHERE name = ?1", [name], |r| r.get(0))?;
    cache.insert(key, id);
    Ok(id)
}

fn album_id(tx: &Transaction, title: &str, artist: i64, cache: &mut HashMap<(String, i64), i64>) -> Result<i64> {
    let key = (title.to_lowercase(), artist);
    if let Some(id) = cache.get(&key) {
        return Ok(*id);
    }
    tx.execute(
        "INSERT INTO albums(title, artist_id) VALUES (?1, ?2) ON CONFLICT(title, artist_id) DO NOTHING",
        params![title, artist],
    )?;
    let id: i64 = tx.query_row("SELECT id FROM albums WHERE title = ?1 AND artist_id = ?2", params![title, artist], |r| r.get(0))?;
    cache.insert(key, id);
    Ok(id)
}

fn write_track(tx: &Transaction, p: &Parsed, artists: &mut HashMap<String, i64>, albums: &mut HashMap<(String, i64), i64>) -> Result<()> {
    let artist = artist_id(tx, &p.artist, artists)?;
    let album_artist = match &p.album_artist {
        Some(name) => artist_id(tx, name, artists)?,
        None => artist,
    };
    let album = album_id(tx, &p.album, album_artist, albums)?;
    tx.execute(
        "INSERT INTO tracks(path, folder_id, title, artist_id, album_id, track_no, disc_no, year, genre, duration,
                            codec, sample_rate, bit_depth, bitrate, bpm, music_key, composer, cover, mtime, size, added_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17, ?18, ?19, ?20, ?21)
         ON CONFLICT(path) DO UPDATE SET
           folder_id = excluded.folder_id, title = excluded.title, artist_id = excluded.artist_id,
           album_id = excluded.album_id, track_no = excluded.track_no, disc_no = excluded.disc_no,
           year = excluded.year, genre = excluded.genre, duration = excluded.duration, codec = excluded.codec,
           sample_rate = excluded.sample_rate, bit_depth = excluded.bit_depth, bitrate = excluded.bitrate,
           bpm = excluded.bpm, music_key = excluded.music_key, composer = excluded.composer,
           cover = excluded.cover, mtime = excluded.mtime, size = excluded.size",
        params![
            p.path, p.folder_id, p.title, artist, album, p.track_no, p.disc_no, p.year, p.genre, p.duration,
            p.codec, p.sample_rate, p.bit_depth, p.bitrate, p.bpm, p.music_key, p.composer, p.cover,
            p.mtime, p.size, db::now()
        ],
    )?;
    Ok(())
}

/// Multi-value ID3 frames separate values with NUL; show them as a list.
fn clean(s: &str) -> Option<String> {
    let s = s.split('\0').map(str::trim).filter(|v| !v.is_empty()).collect::<Vec<_>>().join(", ");
    (!s.is_empty()).then_some(s)
}

fn leading_number(s: &str) -> Option<i64> {
    let digits: String = s.trim().chars().take_while(|c| c.is_ascii_digit()).collect();
    digits.parse().ok()
}

fn codec_name(file_type: Option<FileType>, ext: &str, bit_depth: Option<i64>) -> String {
    match file_type {
        Some(FileType::Mpeg) => "MP3".into(),
        Some(FileType::Flac) => "FLAC".into(),
        Some(FileType::Wav) => "WAV".into(),
        Some(FileType::Aac) => "AAC".into(),
        Some(FileType::Vorbis) => "Ogg Vorbis".into(),
        Some(FileType::Opus) => "Opus".into(),
        Some(FileType::Mp4) => if bit_depth.is_some() { "ALAC".into() } else { "AAC".into() },
        _ => ext.to_uppercase(),
    }
}

/// None when the file can't be read as audio at all (damaged, mislabelled).
fn parse(f: &Found, covers: &CoverCache) -> Option<Parsed> {
    let path = &f.path;
    let ext = path.extension().map(|e| e.to_string_lossy().to_lowercase()).unwrap_or_default();
    let mut p = Parsed {
        path: path.to_string_lossy().into_owned(),
        folder_id: f.folder_id,
        mtime: f.mtime,
        size: f.size,
        ..Default::default()
    };
    let mut title = None;
    let mut artist = None;
    let mut album = None;
    let file_type;

    {
        let file = lofty::read_from_path(path).ok()?;
        file_type = Some(file.file_type());
        let props = file.properties();
        p.duration = props.duration().as_secs_f64();
        p.bitrate = props.audio_bitrate().map(i64::from);
        p.sample_rate = props.sample_rate().map(i64::from);
        p.bit_depth = props.bit_depth().map(i64::from);

        let mut picture: Option<&[u8]> = None;
        let mut any_picture: Option<&[u8]> = None;
        // The primary tag wins; other tags fill whatever it lacks.
        let mut tags: Vec<_> = file.tags().iter().collect();
        if let Some(primary) = file.primary_tag() {
            tags.retain(|t| t.tag_type() != primary.tag_type());
            tags.insert(0, primary);
        }
        for tag in tags {
            title = title.or_else(|| tag.title().and_then(|s| clean(&s)));
            artist = artist.or_else(|| tag.artist().and_then(|s| clean(&s)));
            album = album.or_else(|| tag.album().and_then(|s| clean(&s)));
            p.genre = p.genre.take().or_else(|| tag.genre().and_then(|s| clean(&s)));
            p.track_no = p.track_no.or_else(|| tag.track().map(i64::from));
            p.disc_no = p.disc_no.or_else(|| tag.disk().map(i64::from));
            p.album_artist = p.album_artist.take().or_else(|| tag.get_string(ItemKey::AlbumArtist).and_then(clean));
            p.year = p.year.or_else(|| {
                [ItemKey::Year, ItemKey::RecordingDate, ItemKey::OriginalReleaseDate, ItemKey::ReleaseDate]
                    .into_iter()
                    .find_map(|k| tag.get_string(k).and_then(leading_number))
                    .filter(|y| (1000..=9999).contains(y))
            });
            p.bpm = p.bpm.or_else(|| {
                [ItemKey::IntegerBpm, ItemKey::Bpm].into_iter().find_map(|k| tag.get_string(k).and_then(leading_number)).filter(|b| *b > 0)
            });
            p.music_key = p.music_key.take().or_else(|| tag.get_string(ItemKey::InitialKey).and_then(clean));
            p.composer = p.composer.take().or_else(|| tag.get_string(ItemKey::Composer).and_then(clean));
            for pic in tag.pictures() {
                if picture.is_none() && pic.pic_type() == PictureType::CoverFront {
                    picture = Some(pic.data());
                }
                if any_picture.is_none() {
                    any_picture = Some(pic.data());
                }
            }
        }
        p.cover = picture.or(any_picture).and_then(|bytes| covers.store(bytes));
    }

    let dir = path.parent();
    if p.cover.is_none() {
        p.cover = dir.and_then(|d| covers.for_folder(d));
    }
    p.codec = Some(codec_name(file_type, &ext, p.bit_depth));
    p.title = title.unwrap_or_else(|| path.file_stem().map(|s| s.to_string_lossy().into_owned()).unwrap_or_default());
    p.artist = artist.unwrap_or_else(|| "Unknown Artist".into());
    // Untagged rips are usually one folder per album.
    p.album = album.unwrap_or_else(|| {
        dir.and_then(|d| d.file_name()).map(|n| n.to_string_lossy().into_owned()).unwrap_or_else(|| "Unknown Album".into())
    });
    Some(p)
}
