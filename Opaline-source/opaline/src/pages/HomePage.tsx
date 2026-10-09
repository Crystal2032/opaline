import { motion } from "framer-motion";
import { coverForAlbum, useCatalog } from "@/stores/catalogStore";
import { useLibrary } from "@/stores/libraryStore";
import { useScan } from "@/stores/scanStore";
import { useUI, type Route } from "@/stores/uiStore";
import { playAlbum, playPlaylist, useHomeFeed, coverForPlaylist, type Card } from "@/music/hooks";
import { greeting } from "@/lib/cx";
import { fadeRise, stagger } from "@/styles/motion";
import { Glass, PillButton } from "@/components/glass/Glass";
import { Artwork, MediaCard, MixCard, SectionHeader } from "@/components/media/Artwork";
import { Shelf } from "@/components/media/Shelf";
import { Icon } from "@/components/ui/Icon";

const routeFor = (card: Card, from: string): Route =>
  card.kind === "album" ? { name: "album", id: card.id, from } : card.kind === "playlist" ? { name: "playlist", id: card.id, from } : { name: "artist", id: card.id, from };

export function HomePage() {
  const navigate = useUI((s) => s.navigate);
  const name = useLibrary((s) => s.profileName);
  const ready = useCatalog((c) => c.ready);
  const feed = useHomeFeed();
  const today = new Date();

  return (
    <motion.div variants={stagger(0.05, 0.05)} initial="hidden" animate="show" className="px-10">
      <motion.header variants={fadeRise} className="pt-9 pb-10">
        <div className="text-[12px] font-medium tracking-[0.14em] text-fg-3 uppercase">
          {today.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}
        </div>
        <h1 className="mt-3 font-serif text-[clamp(44px,4.2vw,64px)] leading-[0.98] tracking-[-0.01em] text-fg">
          {greeting(today)}
          {name && (
            <>
              , <span className="italic">{name}</span>
            </>
          )}
        </h1>
        {ready && <p className="mt-3 max-w-[56ch] text-[15px] text-fg-2">{feed.tagline}</p>}
      </motion.header>

      {ready && feed.empty && (
        <motion.div variants={fadeRise}>
          <FirstRun />
        </motion.div>
      )}

      {feed.recent.length > 0 && (
        <motion.div variants={fadeRise}>
          <Shelf title="Recently played" itemWidth="clamp(168px, 12.5vw, 212px)">
            {feed.recent.map((card) => (
              <MediaCard
                key={card.key}
                spec={card.spec}
                title={card.title}
                subtitle={card.subtitle}
                layoutId={`recent-${card.id}`}
                onOpen={() => navigate(routeFor(card, `recent-${card.id}`))}
                onPlay={card.play}
              />
            ))}
          </Shelf>
        </motion.div>
      )}

      {feed.featured.cards.length > 0 && (
        <motion.section variants={fadeRise} className="mt-8">
          <SectionHeader
            title={feed.featured.title}
            subtitle={feed.featured.subtitle}
            action={{ label: "Show all", onClick: () => navigate({ name: "library", tab: feed.featured.cards[0].kind === "album" ? "albums" : "playlists" }) }}
          />
          <div className="grid grid-cols-6 gap-x-6 gap-y-8">
            {feed.featured.cards.map((card) => (
              <MediaCard
                key={card.key}
                spec={card.spec}
                title={card.title}
                subtitle={card.subtitle}
                layoutId={`mfy-${card.id}`}
                onOpen={() => navigate(routeFor(card, `mfy-${card.id}`))}
                onPlay={card.play}
              />
            ))}
          </div>
        </motion.section>
      )}

      {feed.mixes.length > 0 && (
        <motion.section variants={fadeRise} className="mt-14">
          <SectionHeader title="Your mixes" subtitle="Endless blends of the artists you return to" />
          <div className="grid grid-cols-4 gap-6">
            {feed.mixes.map((p) => (
              <MixCard
                key={p.id}
                spec={coverForPlaylist(p)}
                title={p.name.replace(/ Mix$/, "")}
                subtitle={p.description}
                layoutId={`mix-${p.id}`}
                onOpen={() => navigate({ name: "playlist", id: p.id, from: `mix-${p.id}` })}
                onPlay={() => playPlaylist(p)}
              />
            ))}
          </div>
        </motion.section>
      )}

      {feed.ranked.rows.length > 0 && (
        <motion.section variants={fadeRise} className="mt-14">
          <SectionHeader title={feed.ranked.title} subtitle={feed.ranked.subtitle} />
          <ol className="grid grid-cols-2 gap-x-10">
            {feed.ranked.rows.map(({ album: a, metric }, i) => (
              <li key={a.id}>
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => navigate({ name: "album", id: a.id, from: `pop-${a.id}` })}
                  onKeyDown={(e) => e.key === "Enter" && navigate({ name: "album", id: a.id, from: `pop-${a.id}` })}
                  className="track-row group grid h-[76px] grid-cols-[34px_56px_minmax(0,1fr)_auto] items-center gap-4 rounded-[14px] px-3"
                >
                  <span className="text-right font-serif text-[26px] text-fg-3 italic tabular-nums">{i + 1}</span>
                  <Artwork spec={coverForAlbum(a)} layoutId={`pop-${a.id}`} radius={9} className="size-14" />
                  <span className="min-w-0">
                    <span className="block truncate text-[14.5px] font-medium text-fg">{a.title}</span>
                    <span className="block truncate text-[12.5px] text-fg-2">
                      <AlbumByline artistId={a.artistId} genre={a.genre} />
                    </span>
                  </span>
                  <span className="flex items-center gap-4">
                    <span className="font-mono text-[11.5px] text-fg-3 tabular-nums">{metric}</span>
                    <button
                      type="button"
                      aria-label={`Play ${a.title}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        playAlbum(a);
                      }}
                      className="grid size-8 place-items-center rounded-full text-fg opacity-0 transition-opacity group-hover:opacity-100 hover:bg-hover"
                    >
                      <Icon name="play" size={15} />
                    </button>
                  </span>
                </div>
              </li>
            ))}
          </ol>
        </motion.section>
      )}
    </motion.div>
  );
}

function AlbumByline({ artistId, genre }: { artistId: string; genre?: string }) {
  const name = useCatalog((c) => c.artists[artistId]?.name ?? "Unknown Artist");
  return <>{genre ? `${name} · ${genre}` : name}</>;
}

/** Shown on a fresh install until the first folder has music in it. */
function FirstRun() {
  const folders = useScan((s) => s.folders.length);
  const scanning = useScan((s) => s.scanning);
  const progress = useScan((s) => s.progress);
  const error = useScan((s) => s.error);
  const pick = useScan((s) => s.pickFolders);

  return (
    <Glass depth="thick" className="mb-12 max-w-[640px] rounded-[22px]">
      <div className="flex items-start gap-5 p-7">
        <span className="grid size-12 shrink-0 place-items-center rounded-full bg-hover text-fg-2">
          <Icon name="folder" size={22} />
        </span>
        <div className="min-w-0">
          <h2 className="text-[19px] font-semibold tracking-[-0.015em] text-fg">{scanning ? "Reading your music" : "Bring in your music"}</h2>
          <p className="mt-1.5 text-[14px] text-fg-2">
            {scanning
              ? progress?.total
                ? `${progress.done.toLocaleString()} of ${progress.total.toLocaleString()} files read. Songs appear here as they're found.`
                : "Looking for MP3, FLAC, WAV, M4A, AAC and Ogg files…"
              : folders
                ? "No songs were found in the folders you added. Add a folder that has music in it."
                : "Choose the folders where you keep music. Opaline reads them, including subfolders, and keeps the library up to date."}
          </p>
          {error && <p className="mt-2 text-[13px] text-fg-2">Couldn't read that folder: {error}</p>}
          {!scanning && (
            <PillButton icon="folder" variant="solid" onClick={() => void pick()} className="mt-5 pr-5 pl-4">
              Add music folder
            </PillButton>
          )}
        </div>
      </div>
    </Glass>
  );
}
