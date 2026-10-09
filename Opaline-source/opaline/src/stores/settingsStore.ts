import { create } from "zustand";
import { persist } from "zustand/middleware";

export type Theme = "system" | "pearl" | "graphite";
export type WindowMaterial = "ambient" | "acrylic" | "mica";
export type Quality = "normal" | "high" | "lossless";

export interface SettingsValues {
  theme: Theme;
  glassIntensity: number; // 0.5 .. 1.5
  reduceTransparency: boolean;
  ambientLight: boolean;
  reducedMotion: boolean;
  refraction: boolean;
  windowMaterial: WindowMaterial;
  crossfade: number; // seconds
  gapless: boolean;
  normalize: boolean;
  quality: Quality;
  launchAtStartup: boolean;
  closeToTray: boolean;
}

interface SettingsState extends SettingsValues {
  set: <K extends keyof SettingsValues>(key: K, value: SettingsValues[K]) => void;
}

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      theme: "system",
      glassIntensity: 1,
      reduceTransparency: false,
      ambientLight: true,
      reducedMotion: false,
      refraction: true,
      windowMaterial: "ambient",
      crossfade: 4,
      gapless: true,
      normalize: true,
      quality: "lossless",
      launchAtStartup: false,
      closeToTray: true,
      set: (key, value) => set({ [key]: value } as Partial<SettingsValues>),
    }),
    { name: "opaline.settings" },
  ),
);
