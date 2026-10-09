import { useEffect } from "react";
import { MotionConfig } from "framer-motion";
import { useSettings } from "@/stores/settingsStore";
import { useAmbientLight, useAppearance, useHotkeys, useOpticRipple, useWindowState } from "@/hooks/useEnvironment";
import { bootstrap } from "@/music/bootstrap";
import { WindowFrame } from "@/components/layout/WindowFrame";
import { TitleBar } from "@/components/layout/TitleBar";
import { Sidebar } from "@/components/layout/Sidebar";
import { MainView } from "@/components/layout/MainView";
import { PlayerBar } from "@/components/player/PlayerBar";
import { NowPlayingView } from "@/components/player/NowPlayingView";
import { TrackMenuHost } from "@/components/media/TrackMenu";

export default function App() {
  useEffect(() => {
    bootstrap().catch((e) => console.error("Opaline couldn't start", e));
  }, []);
  useAmbientLight();
  useOpticRipple();
  useAppearance();
  useHotkeys();
  useWindowState();
  const reducedMotion = useSettings((s) => s.reducedMotion);

  return (
    <MotionConfig reducedMotion={reducedMotion ? "always" : "user"}>
      <WindowFrame>
        <div className="absolute inset-0 flex">
          <Sidebar />
          <MainView />
        </div>
        <NowPlayingView />
        <TitleBar />
        <PlayerBar />
      </WindowFrame>
      <TrackMenuHost />
    </MotionConfig>
  );
}
