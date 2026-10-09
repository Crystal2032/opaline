// Output devices shown in the player. Switching output is not wired to the
// audio engine yet; the system default device is always used.

export const devices = [
  { id: "speakers", name: "Speakers", detail: "Realtek High Definition Audio", kind: "speaker" as const },
  { id: "headphones", name: "WH-1000XM5", detail: "Bluetooth headphones", kind: "headphones" as const },
  { id: "monitors", name: "Studio Monitors", detail: "Focusrite Scarlett 2i2", kind: "speaker" as const },
  { id: "living-room", name: "Living Room", detail: "Sonos Era 100", kind: "cast" as const },
];
