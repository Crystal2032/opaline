// Sample catalog for the browser preview. Every artist, album and lyric here
// is fictional. MockMusicProvider turns it into catalog entities.

import { seeded } from "@/music/format";

export type Motif = "haze" | "horizon" | "bloom" | "fold" | "type" | "blinds" | "portrait";

export interface Artist {
  id: string;
  name: string;
  genre: string;
  monthlyListeners: number;
  palette: [string, string, string];
}

export interface LyricLine {
  at: number; // seconds
  text: string;
}

export interface Track {
  id: string;
  title: string;
  artistId: string;
  albumId: string;
  duration: number;
  number: number;
  plays: number;
  bpm: number;
  key: string;
  explicit?: boolean;
  lyrics?: LyricLine[];
}

export interface Album {
  id: string;
  title: string;
  artistId: string;
  year: number;
  released: string;
  genre: string;
  label: string;
  palette: [string, string, string];
  motif: Motif;
  trackIds: string[];
  format: string;
}

export interface Playlist {
  id: string;
  name: string;
  description: string;
  owner: string;
  kind: "user" | "made-for-you" | "mix" | "liked";
  palette: [string, string, string];
  motif: Motif;
  trackIds: string[];
  updated: string;
}

export const artists: Artist[] = [
  { id: "mira-vale", name: "Mira Vale", genre: "Dream pop", monthlyListeners: 2_840_112, palette: ["#c9c1e4", "#e7c9cf", "#bcd3e6"] },
  { id: "juniper-sky", name: "Juniper Sky", genre: "Ambient electronic", monthlyListeners: 1_204_388, palette: ["#bdd0e2", "#d7d4de", "#aab7c9"] },
  { id: "oona-park", name: "Oona Park", genre: "Bedroom pop", monthlyListeners: 3_918_004, palette: ["#efc7b6", "#e3bcc3", "#f4e4da"] },
  { id: "nolan-reyes", name: "Nolan Reyes", genre: "Indie folk", monthlyListeners: 864_530, palette: ["#d8d2c8", "#b9c4c9", "#ece7df"] },
  { id: "saint-lumen", name: "Saint Lumen", genre: "Neo-soul", monthlyListeners: 1_577_920, palette: ["#b99aa4", "#6f5f6e", "#dcc2c5"] },
  { id: "halcyon-drift", name: "Halcyon Drift", genre: "Downtempo", monthlyListeners: 702_115, palette: ["#b3acd3", "#9fa9bd", "#d9d6e8"] },
  { id: "elise-moreau", name: "Élise Moreau", genre: "Modern classical", monthlyListeners: 1_096_442, palette: ["#e9e5e1", "#b9b4bd", "#cfd6de"] },
  { id: "kaito-haze", name: "Kaito Haze", genre: "Lo-fi, city pop", monthlyListeners: 2_216_870, palette: ["#b7cde0", "#f0c2b2", "#8f97a8"] },
  { id: "paloma-wren", name: "Paloma Wren", genre: "Alt R&B", monthlyListeners: 2_671_305, palette: ["#f0c9b8", "#d6a6ae", "#f7e3d6"] },
  { id: "quiet-hours", name: "The Quiet Hours", genre: "Indie", monthlyListeners: 540_981, palette: ["#dfe6ee", "#e6cdd2", "#c4ccd9"] },
];

interface AlbumSeed extends Omit<Album, "trackIds"> {
  tracks: [string, string, number?][]; // title, m:ss, bpm
}

const albumSeeds: AlbumSeed[] = [
  {
    id: "pastel-hours", title: "Pastel Hours", artistId: "mira-vale", year: 2025, released: "14 March 2025", genre: "Dream pop",
    label: "Glasshouse Records", palette: ["#c7bfe3", "#e8c7cd", "#b9d1e6"], motif: "haze", format: "Lossless · 24-bit / 96 kHz",
    tracks: [["Soft Focus", "3:34", 92], ["Lilac Hour", "4:02", 88], ["Photographs of Weather", "3:48", 96], ["Slow Bloom", "4:21", 84], ["Velour", "3:12", 100], ["Somewhere Pale", "5:06", 78], ["Evening Glass", "3:57", 90]],
  },
  {
    id: "low-tide-fm", title: "Low Tide FM", artistId: "juniper-sky", year: 2024, released: "2 August 2024", genre: "Ambient",
    label: "Northlight", palette: ["#bcd0e3", "#dedbe4", "#a9b5c7"], motif: "horizon", format: "Lossless · 24-bit / 48 kHz",
    tracks: [["Signal at Dusk", "5:44", 70], ["Shoreline Loop", "6:10", 72], ["Weather Report", "4:38", 76], ["Low Tide", "7:02", 64], ["Static Gardens", "5:19", 68], ["Harbour Lights", "4:55", 74]],
  },
  {
    id: "afterglow", title: "Afterglow", artistId: "oona-park", year: 2026, released: "9 January 2026", genre: "Bedroom pop",
    label: "Paper Moon", palette: ["#efc6b5", "#e2bcc4", "#f3e2d8"], motif: "bloom", format: "Lossless · 16-bit / 44.1 kHz",
    tracks: [["Afterglow Lane", "3:19", 104], ["Peach Signal", "2:58", 112], ["Text Me When You're Home", "3:41", 98], ["Cherry Soda Sky", "3:05", 108], ["Sleepover", "3:36", 94], ["Glow", "2:49", 116], ["Porch Light", "4:12", 86], ["Goodnight, Again", "3:27", 90]],
  },
  {
    id: "paper-rivers", title: "Paper Rivers", artistId: "nolan-reyes", year: 2023, released: "20 October 2023", genre: "Indie folk",
    label: "Ferrywood", palette: ["#d9d3c9", "#b8c3c9", "#ede8e0"], motif: "fold", format: "Lossless · 24-bit / 96 kHz",
    tracks: [["Paper Rivers", "4:14", 82], ["Kettle Song", "3:22", 96], ["The Long Field", "5:03", 76], ["Linen Sky", "3:48", 88], ["Tidewater", "4:36", 80], ["Letters I Didn't Send", "4:51", 72]],
  },
  {
    id: "velvet-weather", title: "Velvet Weather", artistId: "saint-lumen", year: 2025, released: "30 May 2025", genre: "Neo-soul",
    label: "Plum Street", palette: ["#b89aa4", "#76646f", "#dcc3c6"], motif: "type", format: "Lossless · 24-bit / 48 kHz",
    tracks: [["Velvet Weather", "4:08", 84], ["Slow Honey", "3:54", 78], ["Mauve", "4:26", 82], ["Late Service", "5:11", 74], ["Cashmere", "3:39", 88], ["Say It Softer", "4:02", 80], ["Umbrella for Two", "3:45", 86]],
  },
  {
    id: "soft-machines", title: "Soft Machines", artistId: "halcyon-drift", year: 2024, released: "12 April 2024", genre: "Downtempo",
    label: "Northlight", palette: ["#b4aed4", "#9fa9be", "#dad7e8"], motif: "blinds", format: "Lossless · 24-bit / 96 kHz",
    tracks: [["Soft Machines", "5:02", 96], ["Lumen", "4:47", 100], ["Glass Elevator", "5:26", 92], ["Nightshift", "4:18", 102], ["Quiet Circuit", "6:04", 88], ["Morning Protocol", "4:33", 98]],
  },
  {
    id: "nocturnes-for-glass", title: "Nocturnes for Glass", artistId: "elise-moreau", year: 2025, released: "7 November 2025", genre: "Modern classical",
    label: "Salle Blanche", palette: ["#e8e4df", "#b7b2bc", "#cdd5dd"], motif: "type", format: "Lossless · 24-bit / 192 kHz",
    tracks: [["Nocturne I · Frost", "4:40", 60], ["Nocturne II · Window", "3:58", 66], ["Nocturne III · Porcelain", "5:12", 58], ["Nocturne IV · Tide", "4:21", 62], ["Nocturne V · Pearl", "6:03", 54], ["Coda", "2:47", 60]],
  },
  {
    id: "rainy-line-7", title: "Rainy Line 7", artistId: "kaito-haze", year: 2026, released: "21 February 2026", genre: "Lo-fi",
    label: "Tram Tapes", palette: ["#b5cbe0", "#efc1b1", "#9199aa"], motif: "blinds", format: "Lossless · 16-bit / 44.1 kHz",
    tracks: [["Rainy Line 7", "2:48", 82], ["Convenience Store 2AM", "2:36", 78], ["Umbrella Rack", "3:04", 84], ["Window Seat", "2:52", 80], ["Last Train Home", "3:17", 76], ["Neon on Wet Pavement", "2:41", 86], ["Kissaten", "3:09", 74]],
  },
  {
    id: "honey-slowly", title: "Honey, Slowly", artistId: "paloma-wren", year: 2025, released: "19 September 2025", genre: "Alt R&B",
    label: "Paper Moon", palette: ["#efc8b7", "#d5a5ad", "#f6e2d5"], motif: "bloom", format: "Lossless · 24-bit / 48 kHz",
    tracks: [["Honey, Slowly", "3:52", 76], ["Terracotta", "3:28", 84], ["Blush", "3:14", 90], ["Silk Road Home", "4:05", 72], ["Two Candles", "3:46", 80], ["Tender", "3:31", 78]],
  },
  {
    id: "everything-is-porcelain", title: "Everything Is Porcelain", artistId: "quiet-hours", year: 2024, released: "6 June 2024", genre: "Indie",
    label: "Ferrywood", palette: ["#dee5ed", "#e5ccd1", "#c3cbd8"], motif: "horizon", format: "Lossless · 16-bit / 44.1 kHz",
    tracks: [["Everything Is Porcelain", "3:58", 118], ["Balcony", "3:21", 124], ["Soft Launch", "3:07", 128], ["Fog Machine", "4:11", 110], ["Pale Blue Sweater", "3:45", 116], ["We Were Glass", "4:30", 104]],
  },
  {
    id: "salt-and-satellite", title: "Salt & Satellite", artistId: "juniper-sky", year: 2026, released: "4 July 2026", genre: "Ambient",
    label: "Northlight", palette: ["#c9ccd6", "#b8b0d4", "#b6cde2"], motif: "haze", format: "Lossless · 24-bit / 96 kHz",
    tracks: [["Salt", "6:22", 66], ["Satellite", "5:48", 70], ["Blue Hour Relay", "7:15", 64], ["Orbit, Slowly", "5:31", 68], ["Sea Glass", "6:04", 62]],
  },
  {
    id: "linen", title: "Linen", artistId: "mira-vale", year: 2023, released: "17 February 2023", genre: "Dream pop",
    label: "Glasshouse Records", palette: ["#ede8e3", "#dfc0c5", "#bfbac4"], motif: "fold", format: "Lossless · 16-bit / 44.1 kHz",
    tracks: [["Linen", "3:44", 90], ["Sundays in White", "4:08", 86], ["Laundry Line", "3:26", 96], ["Faded Denim", "3:59", 92], ["Cotton Clouds", "4:33", 82], ["Hush", "3:18", 88]],
  },
];

const toSeconds = (t: string) => {
  const [m, s] = t.split(":").map(Number);
  return m * 60 + s;
};

const KEYS = ["A minor", "C major", "F major", "D minor", "E♭ major", "G major", "B♭ minor", "E minor"];

const LYRICS: Record<string, string[]> = {
  "pastel-hours-1": [
    "", "Morning comes in lavender", "Through the curtain, through the glass", "I leave the kettle singing", "Let the quiet hours pass",
    "", "Soft focus on the ceiling", "Every edge begins to blur", "I don't need to see it clearly", "To know that it was her",
    "", "Hold it like a photograph", "Left too long out in the sun", "All the colors fading kindly", "Into only one",
    "", "Soft focus, soft focus", "Keep it pale and keep it near", "Soft focus, soft focus", "Everything's alright from here",
  ],
  "afterglow-1": [
    "", "Streetlights humming out of tune", "Peach and violet afternoon", "Your jacket on the passenger side", "Windows down, we're taking our time",
    "", "And it's the afterglow", "Holding on to what we know", "Every sign along the road", "Says slow, slow, slow",
    "", "Coral clouds above the lane", "Smell of summer after rain", "If this is all we get to keep", "I'll keep it like a dream half asleep",
    "", "In the afterglow", "In the afterglow",
  ],
  "velvet-weather-1": [
    "", "Grey silk on the window", "Low light in the room", "Radio on the counter", "Playing something blue",
    "", "Velvet weather", "Nothing needs to move", "Velvet weather", "Just me and you",
    "", "Let the city hurry", "Let the phones all ring", "We've got nowhere to be", "And no one to be",
    "", "Velvet weather, velvet weather",
  ],
  "rainy-line-7-1": [
    "", "(instrumental)",
  ],
};

function makeLyrics(key: string, duration: number): LyricLine[] | undefined {
  const lines = LYRICS[key];
  if (!lines) return undefined;
  const start = 12;
  const step = (duration - start - 20) / lines.length;
  return lines.map((text, i) => ({ at: Math.round(start + i * step), text }));
}

export const tracks: Record<string, Track> = {};
export const albums: Album[] = albumSeeds.map(({ tracks: seeds, ...album }) => {
  const rand = seeded(album.id);
  const trackIds = seeds.map(([title, len, bpm], i) => {
    const id = `${album.id}-${i + 1}`;
    const duration = toSeconds(len);
    tracks[id] = {
      id,
      title,
      artistId: album.artistId,
      albumId: album.id,
      duration,
      number: i + 1,
      plays: Math.round((1 - i * 0.08) * (200_000 + rand() * 9_000_000)),
      bpm: bpm ?? 90,
      key: KEYS[Math.floor(rand() * KEYS.length)],
      lyrics: makeLyrics(id, duration),
    };
    return id;
  });
  return { ...album, trackIds };
});

export const albumById = Object.fromEntries(albums.map((a) => [a.id, a])) as Record<string, Album>;
export const artistById = Object.fromEntries(artists.map((a) => [a.id, a])) as Record<string, Artist>;

const pick = (seed: string, count: number) => {
  const rand = seeded(seed);
  const all = Object.keys(tracks);
  const out = new Set<string>();
  while (out.size < count) out.add(all[Math.floor(rand() * all.length)]);
  return [...out];
};

export const playlists: Playlist[] = [
  { id: "liked", name: "Liked Songs", description: "Everything you've hearted, newest first.", owner: "Mia", kind: "liked", palette: ["#d6cfe8", "#ecd4d6", "#cfdcea"], motif: "haze", trackIds: [], updated: "Today" },
  { id: "slow-mornings", name: "Slow Mornings", description: "Coffee, linen, light through the blinds.", owner: "Mia", kind: "user", palette: ["#efe6dc", "#e3c9c4", "#c9d4dd"], motif: "blinds", trackIds: pick("slow-mornings", 14), updated: "2 days ago" },
  { id: "late-night-glass", name: "Late Night Glass", description: "For the hour after everyone's asleep.", owner: "Mia", kind: "user", palette: ["#9d98b6", "#6e6c82", "#b8b2cf"], motif: "horizon", trackIds: pick("late-night-glass", 16), updated: "Last week" },
  { id: "focus-in-pastel", name: "Focus in Pastel", description: "Instrumentals that stay out of the way.", owner: "Mia", kind: "user", palette: ["#d5d9e6", "#c9c3e0", "#e6e2ec"], motif: "fold", trackIds: pick("focus-in-pastel", 12), updated: "3 weeks ago" },
  { id: "sunday-reset", name: "Sunday Reset", description: "Open the windows. Change the sheets.", owner: "Mia", kind: "user", palette: ["#f0dcd2", "#e8c6c3", "#dbe3ea"], motif: "bloom", trackIds: pick("sunday-reset", 13), updated: "1 month ago" },

  { id: "discover-weekly", name: "Discover Weekly", description: "New music picked for you every Monday.", owner: "Opaline", kind: "made-for-you", palette: ["#c8c2e2", "#b8cde2", "#e6d6de"], motif: "haze", trackIds: pick("discover-weekly", 20), updated: "Monday" },
  { id: "release-radar", name: "Release Radar", description: "The latest from artists you follow.", owner: "Opaline", kind: "made-for-you", palette: ["#eccbbd", "#dcc2cf", "#f2e6dc"], motif: "bloom", trackIds: pick("release-radar", 18), updated: "Friday" },
  { id: "on-repeat", name: "On Repeat", description: "Songs you can't stop playing.", owner: "Opaline", kind: "made-for-you", palette: ["#bfc9dc", "#d6c8dc", "#a9b3c8"], motif: "horizon", trackIds: pick("on-repeat", 15), updated: "Today" },
  { id: "time-capsule", name: "Time Capsule", description: "Songs from the summer you first found us.", owner: "Opaline", kind: "made-for-you", palette: ["#e5dfd6", "#d3bfc3", "#c8d0d6"], motif: "fold", trackIds: pick("time-capsule", 16), updated: "Yesterday" },
  { id: "repeat-rewind", name: "Repeat Rewind", description: "What you loved a few months ago.", owner: "Opaline", kind: "made-for-you", palette: ["#d9cde4", "#e9d2cf", "#c4d4e3"], motif: "blinds", trackIds: pick("repeat-rewind", 14), updated: "Sunday" },
  { id: "daylist", name: "Pearl Tuesday Evening", description: "Your daylist, updated through the day.", owner: "Opaline", kind: "made-for-you", palette: ["#ece9e5", "#cbc4dc", "#e2cdd1"], motif: "haze", trackIds: pick("daylist", 12), updated: "1 hour ago" },

  { id: "mix-dream", name: "Dream Pop Mix", description: "Mira Vale, The Quiet Hours, Oona Park and more", owner: "Opaline", kind: "mix", palette: ["#cbc3e5", "#e9cbd0", "#bdd4e8"], motif: "haze", trackIds: pick("mix-dream", 16), updated: "Today" },
  { id: "mix-ambient", name: "Ambient Mix", description: "Juniper Sky, Élise Moreau, Halcyon Drift and more", owner: "Opaline", kind: "mix", palette: ["#bccee0", "#d9d6e2", "#a8b4c6"], motif: "horizon", trackIds: pick("mix-ambient", 16), updated: "Today" },
  { id: "mix-soul", name: "Late Soul Mix", description: "Saint Lumen, Paloma Wren and more", owner: "Opaline", kind: "mix", palette: ["#c1a2ab", "#806c77", "#e0c7c9"], motif: "bloom", trackIds: pick("mix-soul", 16), updated: "Today" },
  { id: "mix-rain", name: "Rainy Window Mix", description: "Kaito Haze, Halcyon Drift, Nolan Reyes and more", owner: "Opaline", kind: "mix", palette: ["#b6ccdf", "#e9c3b5", "#959dad"], motif: "blinds", trackIds: pick("mix-rain", 16), updated: "Today" },
];

export const playlistById = Object.fromEntries(playlists.map((p) => [p.id, p])) as Record<string, Playlist>;

export const genres: { id: string; name: string; palette: [string, string, string]; motif: Motif }[] = [
  { id: "ambient", name: "Ambient", palette: ["#bcd0e3", "#dedbe4", "#a9b5c7"], motif: "horizon" },
  { id: "dream-pop", name: "Dream Pop", palette: ["#c7bfe3", "#e8c7cd", "#b9d1e6"], motif: "haze" },
  { id: "neo-soul", name: "Neo-Soul", palette: ["#b89aa4", "#76646f", "#dcc3c6"], motif: "bloom" },
  { id: "lo-fi", name: "Lo-fi", palette: ["#b5cbe0", "#efc1b1", "#9199aa"], motif: "blinds" },
  { id: "classical", name: "Modern Classical", palette: ["#e8e4df", "#b7b2bc", "#cdd5dd"], motif: "fold" },
  { id: "indie-folk", name: "Indie Folk", palette: ["#d9d3c9", "#b8c3c9", "#ede8e0"], motif: "fold" },
  { id: "rnb", name: "Alt R&B", palette: ["#efc8b7", "#d5a5ad", "#f6e2d5"], motif: "bloom" },
  { id: "focus", name: "Focus", palette: ["#d5d9e6", "#c9c3e0", "#e6e2ec"], motif: "haze" },
];

export const recentlyPlayed: { type: "album" | "playlist"; id: string }[] = [
  { type: "album", id: "pastel-hours" },
  { type: "playlist", id: "slow-mornings" },
  { type: "album", id: "velvet-weather" },
  { type: "album", id: "low-tide-fm" },
  { type: "playlist", id: "discover-weekly" },
  { type: "album", id: "rainy-line-7" },
  { type: "album", id: "afterglow" },
  { type: "album", id: "nocturnes-for-glass" },
  { type: "playlist", id: "late-night-glass" },
  { type: "album", id: "honey-slowly" },
];

export const popularAlbumIds = ["afterglow", "honey-slowly", "pastel-hours", "rainy-line-7", "velvet-weather", "salt-and-satellite", "everything-is-porcelain", "soft-machines"];

export const credits = (trackId: string) => {
  const t = tracks[trackId];
  const artist = artistById[t.artistId];
  const rand = seeded(trackId);
  const people = ["Ines Calder", "Theo Marsh", "Ren Aoki", "Lucía Ferro", "Sam Okafor", "Hana Lind", "Jules Varga"];
  const p = () => people[Math.floor(rand() * people.length)];
  return [
    { role: "Performed by", names: [artist.name] },
    { role: "Written by", names: [artist.name, p()] },
    { role: "Produced by", names: [p()] },
    { role: "Mixed by", names: [p()] },
  ];
};
