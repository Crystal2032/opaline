// Album artwork: embedded pictures or a cover image beside the audio files.
// Each distinct image is stored once as a 640px JPEG named by its content
// hash, with a three-colour palette for the UI's ambient light.

use std::collections::HashMap;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::Mutex;

use image::codecs::jpeg::JpegEncoder;
use image::DynamicImage;

const MAX_EDGE: u32 = 640;
const FOLDER_NAMES: [&str; 6] = ["cover", "folder", "front", "album", "albumart", "albumartlarge"];
const IMAGE_EXTS: [&str; 4] = ["jpg", "jpeg", "png", "webp"];

pub struct CoverCache {
    dir: PathBuf,
    /// hash -> palette, for every cover already on disk.
    known: Mutex<HashMap<String, String>>,
    /// Covers written during this scan that still need a database row.
    fresh: Mutex<Vec<(String, String)>>,
    /// directory -> hash of its cover image, if it has one.
    folders: Mutex<HashMap<PathBuf, Option<String>>>,
}

impl CoverCache {
    pub fn new(dir: PathBuf, known: HashMap<String, String>) -> Self {
        Self { dir, known: Mutex::new(known), fresh: Mutex::default(), folders: Mutex::default() }
    }

    pub fn take_fresh(&self) -> Vec<(String, String)> {
        std::mem::take(&mut *self.fresh.lock().unwrap())
    }

    /// Stores an image and returns its hash, or None if it can't be decoded.
    pub fn store(&self, bytes: &[u8]) -> Option<String> {
        let hash = blake3::hash(bytes).to_hex()[..24].to_string();
        if self.known.lock().unwrap().contains_key(&hash) {
            return Some(hash);
        }
        let img = image::load_from_memory(bytes).ok()?;
        let palette = palette(&img);
        let out = self.dir.join(format!("{hash}.jpg"));
        if !out.exists() {
            // Write under a unique name, then rename, so parallel workers never collide.
            let tmp = self.dir.join(format!("{hash}.{:?}.tmp", std::thread::current().id()));
            let small = if img.width() > MAX_EDGE || img.height() > MAX_EDGE { img.thumbnail(MAX_EDGE, MAX_EDGE) } else { img };
            let file = fs::File::create(&tmp).ok()?;
            let mut writer = std::io::BufWriter::new(file);
            JpegEncoder::new_with_quality(&mut writer, 88).encode_image(&small.to_rgb8()).ok()?;
            drop(writer);
            fs::rename(&tmp, &out).ok()?;
        }
        self.known.lock().unwrap().insert(hash.clone(), palette.clone());
        self.fresh.lock().unwrap().push((hash.clone(), palette));
        Some(hash)
    }

    /// Cover image sitting next to the audio files (cover.jpg, folder.png...).
    pub fn for_folder(&self, dir: &Path) -> Option<String> {
        if let Some(hit) = self.folders.lock().unwrap().get(dir) {
            return hit.clone();
        }
        let found = find_folder_image(dir).and_then(|p| fs::read(p).ok()).and_then(|bytes| self.store(&bytes));
        self.folders.lock().unwrap().insert(dir.to_path_buf(), found.clone());
        found
    }
}

fn find_folder_image(dir: &Path) -> Option<PathBuf> {
    let mut best: Option<(usize, PathBuf)> = None;
    for entry in fs::read_dir(dir).ok()?.flatten() {
        let path = entry.path();
        let (Some(stem), Some(ext)) = (path.file_stem(), path.extension()) else { continue };
        let stem = stem.to_string_lossy().to_lowercase();
        let ext = ext.to_string_lossy().to_lowercase();
        if !IMAGE_EXTS.contains(&ext.as_str()) {
            continue;
        }
        if let Some(rank) = FOLDER_NAMES.iter().position(|n| *n == stem) {
            if best.as_ref().map_or(true, |(r, _)| rank < *r) {
                best = Some((rank, path));
            }
        }
    }
    best.map(|(_, p)| p)
}

/// Three representative colours as "#rrggbb,#rrggbb,#rrggbb".
/// Colours are bucketed and ranked by area, nudged toward more saturated ones.
fn palette(img: &DynamicImage) -> String {
    let small = img.thumbnail_exact(32, 32).to_rgb8();
    let mut buckets: HashMap<u16, (u64, u64, u64, u64)> = HashMap::new();
    for p in small.pixels() {
        let [r, g, b] = p.0;
        let key = ((r as u16 >> 4) << 8) | ((g as u16 >> 4) << 4) | (b as u16 >> 4);
        let e = buckets.entry(key).or_default();
        e.0 += r as u64;
        e.1 += g as u64;
        e.2 += b as u64;
        e.3 += 1;
    }
    let mut colors: Vec<([u8; 3], f64)> = buckets
        .values()
        .map(|&(r, g, b, n)| {
            let c = [(r / n) as u8, (g / n) as u8, (b / n) as u8];
            let max = *c.iter().max().unwrap() as f64;
            let min = *c.iter().min().unwrap() as f64;
            let sat = if max == 0.0 { 0.0 } else { (max - min) / max };
            (c, n as f64 * (0.4 + sat))
        })
        .collect();
    colors.sort_by(|a, b| b.1.total_cmp(&a.1));

    let dist = |a: [u8; 3], b: [u8; 3]| {
        let d = |i: usize| (a[i] as f64 - b[i] as f64).powi(2);
        (d(0) + d(1) + d(2)).sqrt()
    };
    let mut picked: Vec<[u8; 3]> = Vec::new();
    for threshold in [64.0, 32.0, 0.0] {
        for (c, _) in &colors {
            if picked.len() == 3 {
                break;
            }
            if picked.iter().all(|p| dist(*p, *c) > threshold) {
                picked.push(*c);
            }
        }
    }
    while picked.len() < 3 {
        picked.push(picked.first().copied().unwrap_or([200, 200, 210]));
    }
    picked.iter().map(|c| format!("#{:02x}{:02x}{:02x}", c[0], c[1], c[2])).collect::<Vec<_>>().join(",")
}
