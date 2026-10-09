// SQLite storage for the local library and for the listener's own data
// (favorites, playlists, history, player state). User data is keyed by the
// UI's global item ids ("local:t:42"), so it also works for future providers.

use std::collections::HashMap;
use std::path::Path;

use rusqlite::{params, Connection};
use serde::{Deserialize, Serialize};

use super::Result;

const SCHEMA: &str = r#"
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS folders (
  id        INTEGER PRIMARY KEY,
  path      TEXT NOT NULL UNIQUE COLLATE NOCASE,
  added_at  INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS artists (
  id    INTEGER PRIMARY KEY,
  name  TEXT NOT NULL UNIQUE COLLATE NOCASE
);

CREATE TABLE IF NOT EXISTS albums (
  id         INTEGER PRIMARY KEY,
  title      TEXT NOT NULL COLLATE NOCASE,
  artist_id  INTEGER NOT NULL REFERENCES artists(id),
  year       INTEGER,
  genre      TEXT,
  cover      TEXT,
  UNIQUE (title, artist_id)
);

CREATE TABLE IF NOT EXISTS covers (
  hash     TEXT PRIMARY KEY,
  palette  TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS tracks (
  id           INTEGER PRIMARY KEY,
  path         TEXT NOT NULL UNIQUE COLLATE NOCASE,
  folder_id    INTEGER REFERENCES folders(id) ON DELETE CASCADE,
  title        TEXT NOT NULL,
  artist_id    INTEGER NOT NULL REFERENCES artists(id),
  album_id     INTEGER NOT NULL REFERENCES albums(id),
  track_no     INTEGER,
  disc_no      INTEGER,
  year         INTEGER,
  genre        TEXT,
  duration     REAL NOT NULL,
  codec        TEXT,
  sample_rate  INTEGER,
  bit_depth    INTEGER,
  bitrate      INTEGER,
  bpm          INTEGER,
  music_key    TEXT,
  composer     TEXT,
  cover        TEXT,
  mtime        INTEGER NOT NULL,
  size         INTEGER NOT NULL,
  added_at     INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS tracks_album  ON tracks(album_id);
CREATE INDEX IF NOT EXISTS tracks_artist ON tracks(artist_id);

CREATE TABLE IF NOT EXISTS favorites (
  item_id     TEXT PRIMARY KEY,
  kind        TEXT NOT NULL,
  created_at  INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS playlists (
  id           INTEGER PRIMARY KEY,
  name         TEXT NOT NULL,
  description  TEXT NOT NULL DEFAULT '',
  created_at   INTEGER NOT NULL,
  updated_at   INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS playlist_items (
  playlist_id  INTEGER NOT NULL REFERENCES playlists(id) ON DELETE CASCADE,
  position     INTEGER NOT NULL,
  track_id     TEXT NOT NULL,
  added_at     INTEGER NOT NULL,
  PRIMARY KEY (playlist_id, position)
);

CREATE TABLE IF NOT EXISTS play_history (
  id            INTEGER PRIMARY KEY,
  track_id      TEXT NOT NULL,
  played_at     INTEGER NOT NULL,
  context_type  TEXT,
  context_id    TEXT,
  context_name  TEXT
);
CREATE INDEX IF NOT EXISTS history_time ON play_history(played_at DESC);

CREATE TABLE IF NOT EXISTS kv (
  key    TEXT PRIMARY KEY,
  value  TEXT NOT NULL
);
"#;

pub fn open(path: &Path) -> Result<Connection> {
    let conn = Connection::open(path)?;
    conn.busy_timeout(std::time::Duration::from_secs(10))?;
    conn.execute_batch("PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL;")?;
    conn.execute_batch(SCHEMA)?;
    Ok(conn)
}

pub fn now() -> i64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_millis() as i64)
        .unwrap_or(0)
}

// ---------------------------------------------------------------------------
// Folders

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct Folder {
    pub id: i64,
    pub path: String,
    pub track_count: i64,
    pub available: bool,
}

pub fn folders(conn: &Connection) -> Result<Vec<Folder>> {
    let mut stmt = conn.prepare(
        "SELECT f.id, f.path, (SELECT count(*) FROM tracks t WHERE t.folder_id = f.id)
         FROM folders f ORDER BY f.path",
    )?;
    let rows = stmt.query_map([], |r| {
        let path: String = r.get(1)?;
        Ok(Folder { id: r.get(0)?, available: Path::new(&path).is_dir(), path, track_count: r.get(2)? })
    })?;
    Ok(rows.collect::<std::result::Result<_, _>>()?)
}

pub fn add_folder(conn: &Connection, path: &str) -> Result<()> {
    conn.execute(
        "INSERT INTO folders(path, added_at) VALUES (?1, ?2) ON CONFLICT(path) DO NOTHING",
        params![path, now()],
    )?;
    Ok(())
}

pub fn remove_folder(conn: &Connection, id: i64) -> Result<()> {
    conn.execute("DELETE FROM tracks WHERE folder_id = ?1", [id])?;
    conn.execute("DELETE FROM folders WHERE id = ?1", [id])?;
    prune(conn)?;
    Ok(())
}

/// Drops albums and artists that no longer have any tracks.
pub fn prune(conn: &Connection) -> Result<()> {
    conn.execute_batch(
        "DELETE FROM albums WHERE id NOT IN (SELECT DISTINCT album_id FROM tracks);
         DELETE FROM artists WHERE id NOT IN (SELECT artist_id FROM tracks UNION SELECT artist_id FROM albums);",
    )?;
    Ok(())
}

// ---------------------------------------------------------------------------
// Library snapshot

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ArtistRow {
    pub id: i64,
    pub name: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AlbumRow {
    pub id: i64,
    pub title: String,
    pub artist_id: i64,
    pub year: Option<i64>,
    pub genre: Option<String>,
    pub cover: Option<String>,
    pub palette: Option<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TrackRow {
    pub id: i64,
    pub path: String,
    pub title: String,
    pub artist_id: i64,
    pub album_id: i64,
    pub track_no: Option<i64>,
    pub disc_no: Option<i64>,
    pub year: Option<i64>,
    pub genre: Option<String>,
    pub duration: f64,
    pub codec: Option<String>,
    pub sample_rate: Option<i64>,
    pub bit_depth: Option<i64>,
    pub bitrate: Option<i64>,
    pub bpm: Option<i64>,
    pub music_key: Option<String>,
    pub composer: Option<String>,
    pub added_at: i64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Snapshot {
    pub artists: Vec<ArtistRow>,
    pub albums: Vec<AlbumRow>,
    pub tracks: Vec<TrackRow>,
    pub covers_dir: String,
}

pub fn snapshot(conn: &Connection, covers_dir: &Path) -> Result<Snapshot> {
    let artists = conn
        .prepare("SELECT id, name FROM artists ORDER BY name")?
        .query_map([], |r| Ok(ArtistRow { id: r.get(0)?, name: r.get(1)? }))?
        .collect::<std::result::Result<_, _>>()?;

    let albums = conn
        .prepare(
            "SELECT a.id, a.title, a.artist_id, a.year, a.genre, a.cover, c.palette
             FROM albums a LEFT JOIN covers c ON c.hash = a.cover ORDER BY a.title",
        )?
        .query_map([], |r| {
            Ok(AlbumRow {
                id: r.get(0)?,
                title: r.get(1)?,
                artist_id: r.get(2)?,
                year: r.get(3)?,
                genre: r.get(4)?,
                cover: r.get(5)?,
                palette: r.get(6)?,
            })
        })?
        .collect::<std::result::Result<_, _>>()?;

    let tracks = conn
        .prepare(
            "SELECT id, path, title, artist_id, album_id, track_no, disc_no, year, genre, duration,
                    codec, sample_rate, bit_depth, bitrate, bpm, music_key, composer, added_at
             FROM tracks ORDER BY album_id, disc_no, track_no, title",
        )?
        .query_map([], |r| {
            Ok(TrackRow {
                id: r.get(0)?,
                path: r.get(1)?,
                title: r.get(2)?,
                artist_id: r.get(3)?,
                album_id: r.get(4)?,
                track_no: r.get(5)?,
                disc_no: r.get(6)?,
                year: r.get(7)?,
                genre: r.get(8)?,
                duration: r.get(9)?,
                codec: r.get(10)?,
                sample_rate: r.get(11)?,
                bit_depth: r.get(12)?,
                bitrate: r.get(13)?,
                bpm: r.get(14)?,
                music_key: r.get(15)?,
                composer: r.get(16)?,
                added_at: r.get(17)?,
            })
        })?
        .collect::<std::result::Result<_, _>>()?;

    Ok(Snapshot { artists, albums, tracks, covers_dir: covers_dir.to_string_lossy().into_owned() })
}

#[derive(Serialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct SearchHits {
    pub tracks: Vec<i64>,
    pub albums: Vec<i64>,
    pub artists: Vec<i64>,
}

/// Every word must match somewhere in the item's title, artist, album or genre.
pub fn search(conn: &Connection, query: &str, limit: i64) -> Result<SearchHits> {
    let words: Vec<String> = query
        .split_whitespace()
        .map(|w| format!("%{}%", w.replace('\\', "\\\\").replace('%', "\\%").replace('_', "\\_")))
        .take(8)
        .collect();
    if words.is_empty() {
        return Ok(SearchHits::default());
    }

    let run = |haystack: &str, from: &str, order: &str| -> Result<Vec<i64>> {
        let cond = vec![format!("{haystack} LIKE ? ESCAPE '\\'"); words.len()].join(" AND ");
        let sql = format!("SELECT x.id FROM {from} WHERE {cond} ORDER BY {order} LIMIT {limit}");
        let mut stmt = conn.prepare(&sql)?;
        let ids = stmt
            .query_map(rusqlite::params_from_iter(words.iter()), |r| r.get(0))?
            .collect::<std::result::Result<_, _>>()?;
        Ok(ids)
    };

    Ok(SearchHits {
        tracks: run(
            "(x.title || ' ' || ar.name || ' ' || al.title || ' ' || ifnull(x.genre, ''))",
            "tracks x JOIN artists ar ON ar.id = x.artist_id JOIN albums al ON al.id = x.album_id",
            "x.title",
        )?,
        albums: run(
            "(x.title || ' ' || ar.name || ' ' || ifnull(x.genre, ''))",
            "albums x JOIN artists ar ON ar.id = x.artist_id",
            "x.title",
        )?,
        artists: run("x.name", "artists x", "x.name")?,
    })
}

// ---------------------------------------------------------------------------
// User data

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Favorite {
    pub id: String,
    pub kind: String,
    pub created_at: i64,
}

#[derive(Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct PlaylistRow {
    pub id: i64,
    pub name: String,
    pub description: String,
    pub created_at: i64,
    pub updated_at: i64,
    pub items: Vec<String>,
    /// When each item was added, parallel to `items`.
    pub added: Vec<i64>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct HistoryRow {
    pub track_id: String,
    pub played_at: i64,
    pub context_type: Option<String>,
    pub context_id: Option<String>,
    pub context_name: Option<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UserData {
    pub favorites: Vec<Favorite>,
    pub playlists: Vec<PlaylistRow>,
    pub history: Vec<HistoryRow>,
    pub play_counts: HashMap<String, i64>,
    pub kv: HashMap<String, String>,
}

pub fn user_data(conn: &Connection) -> Result<UserData> {
    let favorites = conn
        .prepare("SELECT item_id, kind, created_at FROM favorites ORDER BY created_at DESC")?
        .query_map([], |r| Ok(Favorite { id: r.get(0)?, kind: r.get(1)?, created_at: r.get(2)? }))?
        .collect::<std::result::Result<_, _>>()?;

    let mut playlists: Vec<PlaylistRow> = conn
        .prepare("SELECT id, name, description, created_at, updated_at FROM playlists ORDER BY created_at")?
        .query_map([], |r| {
            Ok(PlaylistRow {
                id: r.get(0)?,
                name: r.get(1)?,
                description: r.get(2)?,
                created_at: r.get(3)?,
                updated_at: r.get(4)?,
                items: Vec::new(),
                added: Vec::new(),
            })
        })?
        .collect::<std::result::Result<_, _>>()?;
    {
        let mut stmt = conn.prepare("SELECT track_id, added_at FROM playlist_items WHERE playlist_id = ?1 ORDER BY position")?;
        for p in playlists.iter_mut() {
            let rows: Vec<(String, i64)> = stmt.query_map([p.id], |r| Ok((r.get(0)?, r.get(1)?)))?.collect::<std::result::Result<_, _>>()?;
            (p.items, p.added) = rows.into_iter().unzip();
        }
    }

    let history = conn
        .prepare(
            "SELECT track_id, played_at, context_type, context_id, context_name
             FROM play_history ORDER BY played_at DESC LIMIT 500",
        )?
        .query_map([], |r| {
            Ok(HistoryRow {
                track_id: r.get(0)?,
                played_at: r.get(1)?,
                context_type: r.get(2)?,
                context_id: r.get(3)?,
                context_name: r.get(4)?,
            })
        })?
        .collect::<std::result::Result<_, _>>()?;

    let play_counts = conn
        .prepare("SELECT track_id, count(*) FROM play_history GROUP BY track_id")?
        .query_map([], |r| Ok((r.get(0)?, r.get(1)?)))?
        .collect::<std::result::Result<_, _>>()?;

    let kv = conn
        .prepare("SELECT key, value FROM kv")?
        .query_map([], |r| Ok((r.get(0)?, r.get(1)?)))?
        .collect::<std::result::Result<_, _>>()?;

    Ok(UserData { favorites, playlists, history, play_counts, kv })
}

pub fn set_favorite(conn: &Connection, id: &str, kind: &str, on: bool) -> Result<()> {
    if on {
        conn.execute(
            "INSERT INTO favorites(item_id, kind, created_at) VALUES (?1, ?2, ?3) ON CONFLICT(item_id) DO NOTHING",
            params![id, kind, now()],
        )?;
    } else {
        conn.execute("DELETE FROM favorites WHERE item_id = ?1", [id])?;
    }
    Ok(())
}

pub fn create_playlist(conn: &Connection, name: &str, description: &str, items: &[String]) -> Result<PlaylistRow> {
    let t = now();
    conn.execute(
        "INSERT INTO playlists(name, description, created_at, updated_at) VALUES (?1, ?2, ?3, ?3)",
        params![name, description, t],
    )?;
    let id = conn.last_insert_rowid();
    set_playlist_items(conn, id, items)?;
    Ok(PlaylistRow {
        id,
        name: name.into(),
        description: description.into(),
        created_at: t,
        updated_at: t,
        items: items.to_vec(),
        added: vec![t; items.len()],
    })
}

pub fn update_playlist(conn: &Connection, id: i64, name: &str, description: &str) -> Result<()> {
    conn.execute(
        "UPDATE playlists SET name = ?2, description = ?3, updated_at = ?4 WHERE id = ?1",
        params![id, name, description, now()],
    )?;
    Ok(())
}

pub fn delete_playlist(conn: &Connection, id: i64) -> Result<()> {
    conn.execute("DELETE FROM playlists WHERE id = ?1", [id])?;
    Ok(())
}

pub fn set_playlist_items(conn: &Connection, id: i64, items: &[String]) -> Result<()> {
    let t = now();
    // Keep each song's original "added" time when the list is reordered.
    let added: HashMap<String, i64> = conn
        .prepare("SELECT track_id, min(added_at) FROM playlist_items WHERE playlist_id = ?1 GROUP BY track_id")?
        .query_map([id], |r| Ok((r.get(0)?, r.get(1)?)))?
        .collect::<std::result::Result<_, _>>()?;
    conn.execute("DELETE FROM playlist_items WHERE playlist_id = ?1", [id])?;
    let mut insert = conn.prepare("INSERT INTO playlist_items(playlist_id, position, track_id, added_at) VALUES (?1, ?2, ?3, ?4)")?;
    for (i, track) in items.iter().enumerate() {
        insert.execute(params![id, i as i64, track, added.get(track).copied().unwrap_or(t)])?;
    }
    conn.execute("UPDATE playlists SET updated_at = ?2 WHERE id = ?1", params![id, t])?;
    Ok(())
}

pub fn add_history(conn: &Connection, track_id: &str, context_type: Option<&str>, context_id: Option<&str>, context_name: Option<&str>) -> Result<()> {
    conn.execute(
        "INSERT INTO play_history(track_id, played_at, context_type, context_id, context_name) VALUES (?1, ?2, ?3, ?4, ?5)",
        params![track_id, now(), context_type, context_id, context_name],
    )?;
    Ok(())
}

pub fn set_kv(conn: &Connection, key: &str, value: &str) -> Result<()> {
    conn.execute(
        "INSERT INTO kv(key, value) VALUES (?1, ?2) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
        params![key, value],
    )?;
    Ok(())
}
