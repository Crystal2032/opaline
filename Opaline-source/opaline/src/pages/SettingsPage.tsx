import type { ReactNode } from "react";
import { motion } from "framer-motion";
import { devices } from "@/services/devices";
import { useScan } from "@/stores/scanStore";
import { isDesktop } from "@/services/window";
import { useSettings, type Quality, type Theme, type WindowMaterial } from "@/stores/settingsStore";
import { usePlayer } from "@/stores/playerStore";
import { fadeRise, stagger } from "@/styles/motion";
import { cx } from "@/lib/cx";
import { Glass, IconButton, PillButton } from "@/components/glass/Glass";
import { Icon } from "@/components/ui/Icon";
import { Segmented, Slider, Toggle } from "@/components/ui/Controls";

export function SettingsPage() {
  const s = useSettings();
  const deviceId = usePlayer((p) => p.deviceId);
  const setDevice = usePlayer((p) => p.setDevice);
  const desktop = isDesktop();

  return (
    <motion.div variants={stagger(0.05)} initial="hidden" animate="show" className="mx-auto max-w-[820px] px-10 pt-9">
      <motion.h1 variants={fadeRise} className="font-serif text-[clamp(44px,4vw,60px)] leading-none text-fg">
        Settings
      </motion.h1>

      <LibraryGroup />

      <Group title="Appearance">
        <Row label="Theme" hint="Pearl is light, Graphite is dark. System follows Windows.">
          <Segmented<Theme>
            id="theme"
            value={s.theme}
            onChange={(v) => s.set("theme", v)}
            options={[
              { value: "system", label: "System" },
              { value: "pearl", label: "Pearl" },
              { value: "graphite", label: "Graphite" },
            ]}
          />
        </Row>
        <Row label="Glass intensity" hint="How strongly glass blurs what sits behind it.">
          <div className="flex w-[220px] items-center gap-3">
            <Slider knob="always" className="flex-1" label="Glass intensity" value={(s.glassIntensity - 0.5) / 1} onCommit={(v) => s.set("glassIntensity", 0.5 + v)} onChange={(v) => v !== null && s.set("glassIntensity", 0.5 + v)} valueText={(v) => `${Math.round((0.5 + v) * 100)}%`} />
            <span className="w-10 text-right font-mono text-[12px] text-fg-2 tabular-nums">{Math.round(s.glassIntensity * 100)}%</span>
          </div>
        </Row>
        <Row label="Ambient light" hint="Tint the window with colors from the album that's playing.">
          <Toggle label="Ambient light" checked={s.ambientLight} onChange={(v) => s.set("ambientLight", v)} />
        </Row>
        <Row label="Edge refraction" hint="Bend light at the edges of glass panels. Uses a little more GPU.">
          <Toggle label="Edge refraction" checked={s.refraction} onChange={(v) => s.set("refraction", v)} />
        </Row>
        <Row label="Reduce transparency" hint="Use solid surfaces instead of glass.">
          <Toggle label="Reduce transparency" checked={s.reduceTransparency} onChange={(v) => s.set("reduceTransparency", v)} />
        </Row>
        <Row label="Reduce motion" hint="Replace movement with simple fades.">
          <Toggle label="Reduce motion" checked={s.reducedMotion} onChange={(v) => s.set("reducedMotion", v)} />
        </Row>
      </Group>

      <Group title="Window">
        <Row label="Window material" hint={desktop ? "Acrylic and Mica let your desktop show through. Windows 11 only." : "Available in the desktop app."}>
          <Segmented<WindowMaterial>
            id="material"
            value={s.windowMaterial}
            onChange={(v) => s.set("windowMaterial", v)}
            disabled={!desktop}
            options={[
              { value: "ambient", label: "Ambient" },
              { value: "acrylic", label: "Acrylic" },
              { value: "mica", label: "Mica" },
            ]}
          />
        </Row>
        <Row label="Open Opaline when Windows starts">
          <Toggle label="Open Opaline when Windows starts" checked={s.launchAtStartup} onChange={(v) => s.set("launchAtStartup", v)} />
        </Row>
        <Row label="Keep playing in the tray when closed" hint="The close button hides the window instead of quitting.">
          <Toggle label="Keep playing in the tray when closed" checked={s.closeToTray} onChange={(v) => s.set("closeToTray", v)} />
        </Row>
      </Group>

      <Group title="Playback">
        <Row label="Crossfade" hint="Blend the end of one song into the next.">
          <div className="flex w-[220px] items-center gap-3">
            <Slider knob="always" className="flex-1" label="Crossfade" value={s.crossfade / 12} onCommit={(v) => s.set("crossfade", Math.round(v * 12))} onChange={(v) => v !== null && s.set("crossfade", Math.round(v * 12))} step={1 / 12} valueText={(v) => `${Math.round(v * 12)} seconds`} />
            <span className="w-10 text-right font-mono text-[12px] text-fg-2 tabular-nums">{s.crossfade ? `${s.crossfade} s` : "Off"}</span>
          </div>
        </Row>
        <Row label="Gapless playback" hint="No silence between tracks on live and classical albums.">
          <Toggle label="Gapless playback" checked={s.gapless} onChange={(v) => s.set("gapless", v)} />
        </Row>
        <Row label="Normalize volume" hint="Keep every song at a similar loudness.">
          <Toggle label="Normalize volume" checked={s.normalize} onChange={(v) => s.set("normalize", v)} />
        </Row>
        <Row label="Streaming quality" hint="Lossless streams up to 24-bit / 192 kHz.">
          <Segmented<Quality>
            id="quality"
            value={s.quality}
            onChange={(v) => s.set("quality", v)}
            options={[
              { value: "normal", label: "Normal" },
              { value: "high", label: "High" },
              { value: "lossless", label: "Lossless" },
            ]}
          />
        </Row>
      </Group>

      <Group title="Output">
        {devices.map((d) => {
          const on = d.id === deviceId;
          return (
            <button key={d.id} type="button" role="radio" aria-checked={on} onClick={() => setDevice(d.id)} className="settings-row flex w-full items-center gap-4 px-5 py-3.5 text-left transition-colors hover:bg-hover">
              <Icon name={d.kind === "headphones" ? "headphones" : d.kind === "cast" ? "cast" : "speaker"} size={20} className={on ? "text-accent" : "text-fg-2"} />
              <span className="min-w-0 flex-1">
                <span className={cx("block text-[14px] font-medium", on ? "text-accent" : "text-fg")}>{d.name}</span>
                <span className="block text-[12.5px] text-fg-3">{d.detail}</span>
              </span>
              <span className={cx("grid size-[18px] place-items-center rounded-full border", on ? "border-transparent bg-accent text-on-solid" : "border-hairline")}>
                {on && <Icon name="check" size={12} strokeWidth={2.2} />}
              </span>
            </button>
          );
        })}
      </Group>

      <motion.p variants={fadeRise} className="mt-10 pb-4 text-[12.5px] leading-relaxed text-fg-3">
        Opaline 0.1.0 · {desktop ? "Desktop · Playing music from this PC." : "Browser preview · Playing from a sample catalog."}
      </motion.p>
    </motion.div>
  );
}

/** Music folders on this PC. Desktop app only. */
function LibraryGroup() {
  const available = useScan((s) => s.available);
  const folders = useScan((s) => s.folders);
  const scanning = useScan((s) => s.scanning);
  const progress = useScan((s) => s.progress);
  const error = useScan((s) => s.error);
  const { pickFolders, removeFolder, rescan } = useScan.getState();
  if (!available) return null;

  const total = folders.reduce((n, f) => n + f.trackCount, 0);
  let status = `${total.toLocaleString()} songs in ${folders.length} ${folders.length === 1 ? "folder" : "folders"}`;
  if (scanning) {
    status =
      progress?.phase === "reading" && progress.total
        ? `Reading ${progress.done.toLocaleString()} of ${progress.total.toLocaleString()} changed files…`
        : progress?.phase === "finishing"
          ? "Finishing up…"
          : "Looking for changes…";
  } else if (progress?.phase === "done" && (progress.added || progress.updated || progress.removed)) {
    status += ` · Last scan: ${progress.added} added, ${progress.updated} updated, ${progress.removed} removed`;
  } else if (progress?.phase === "failed") {
    status = `The scan stopped: ${progress.error ?? "unknown error"}`;
  }

  return (
    <Group title="Library">
      {folders.map((f) => (
        <div key={f.id} className="settings-row flex min-h-[64px] items-center gap-4 px-5 py-3">
          <Icon name="folder" size={20} className={f.available ? "text-fg-2" : "text-fg-3"} />
          <div className="min-w-0 flex-1">
            <div className="truncate text-[14px] font-medium text-fg" title={f.path}>
              {f.path}
            </div>
            <div className="mt-0.5 text-[12.5px] text-fg-3">{f.available ? `${f.trackCount.toLocaleString()} songs` : "Not connected. Its songs stay in your library until it's back."}</div>
          </div>
          <IconButton icon="close" label={`Remove ${f.path}`} disabled={scanning} onClick={() => void removeFolder(f.id)} />
        </div>
      ))}
      <div className="settings-row flex min-h-[64px] items-center justify-between gap-6 px-5 py-3.5">
        <div className="min-w-0 text-[12.5px] text-fg-3">{folders.length ? status : "Add the folders where you keep music. Subfolders are included."}</div>
        <div className="flex shrink-0 items-center gap-2">
          {folders.length > 0 && (
            <PillButton icon="refresh" disabled={scanning} onClick={() => void rescan()}>
              {scanning ? "Scanning…" : "Rescan"}
            </PillButton>
          )}
          <PillButton icon="folder" variant="solid" disabled={scanning} onClick={() => void pickFolders()}>
            Add folder
          </PillButton>
        </div>
      </div>
      {error && !scanning && <div className="settings-row px-5 py-3 text-[12.5px] text-fg-2">{error}</div>}
    </Group>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <motion.section variants={fadeRise} className="mt-10">
      <h2 className="mb-3 px-1 text-[11.5px] font-medium tracking-[0.14em] text-fg-3 uppercase">{title}</h2>
      <Glass depth="thin" className="settings-group overflow-hidden rounded-[16px]">
        {children}
      </Glass>
    </motion.section>
  );
}

function Row({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="settings-row flex min-h-[64px] items-center justify-between gap-8 px-5 py-3.5">
      <div className="min-w-0">
        <div className="text-[14px] font-medium text-fg">{label}</div>
        {hint && <div className="mt-0.5 text-[12.5px] text-fg-3">{hint}</div>}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}
