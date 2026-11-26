import { Compass } from "lucide-react";
import { useEffect } from "react";
import { formatCoord, PLACES, type Place } from "@/data/places";
import type { GlobeMode } from "@/components/globe/GlobeScene";

const MODE_LABEL: Record<GlobeMode, string> = {
  drift: "Turning",
  hand: "In your hand",
  hold: "Holding",
};

type Props = {
  ready: boolean;
  selectedId: string | null;
  mode: GlobeMode;
  onSelect: (id: string | null) => void;
};

export function AtlasOverlay({ ready, selectedId, mode, onSelect }: Props) {
  const selected = PLACES.find((place) => place.id === selectedId) ?? null;

  useEffect(() => {
    if (!selectedId) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    document.getElementById(`place-${selectedId}`)?.scrollIntoView({
      block: "nearest",
      behavior: reduce ? "auto" : "smooth",
    });
  }, [selectedId]);

  return (
    <>
      <div className="scrim-top pointer-events-none absolute inset-x-0 top-0 h-44 md:h-56" />
      <div className="vignette pointer-events-none absolute inset-0" />
      <div className="pointer-events-none absolute inset-0 flex flex-col p-3 md:flex-row md:p-6">
        <header className="max-w-md px-2 pt-2 md:px-2 md:pt-2">
          <p className="flex items-center gap-2 text-xs tracking-widest text-primary uppercase">
            <Compass className="size-4" aria-hidden="true" />
            Atlas
          </p>
          <h1 className="font-display mt-2 text-4xl leading-none text-fg md:text-6xl">Meridian</h1>
          <p className="mt-3 max-w-xs text-sm leading-relaxed text-muted">
            A night globe of places worth the journey. Drag to turn it. Choose a light and the
            camera draws near.
          </p>
        </header>

        <aside className="bg-surface/80 pointer-events-auto mt-auto flex h-72 w-full flex-col overflow-hidden rounded-2xl border border-fg/10 shadow-2xl backdrop-blur-md md:mt-0 md:ml-auto md:h-auto md:w-80 md:self-stretch">
          <div className="border-b border-fg/10 px-4 py-3">
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs tracking-widest text-muted uppercase">Places</p>
              <p className="text-xs text-primary">{ready ? MODE_LABEL[mode] : "Charting"}</p>
            </div>
            {selected ? (
              <SelectedPlace place={selected} onRelease={() => onSelect(null)} />
            ) : (
              <p className="mt-2 text-sm leading-relaxed text-muted">
                {PLACES.length} shores, cities, and high places. Tap one to hold the view.
              </p>
            )}
          </div>
          <ul className="min-h-0 flex-1 overflow-y-auto">
            {PLACES.map((place) => {
              const active = place.id === selectedId;
              return (
                <li key={place.id} id={`place-${place.id}`}>
                  <button
                    type="button"
                    aria-pressed={active}
                    onClick={() => onSelect(place.id)}
                    className={`flex min-h-11 w-full items-center gap-3 px-4 py-3 text-left ${
                      active ? "bg-fg/5" : "hover:bg-fg/5"
                    }`}
                  >
                    <span
                      className={`size-2 shrink-0 rounded-full ${active ? "bg-primary" : "bg-muted"}`}
                      aria-hidden="true"
                    />
                    <span className="min-w-0">
                      <span className="block truncate text-sm text-fg">{place.name}</span>
                      <span className="block truncate text-xs text-muted">{place.region}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </aside>
      </div>
      <p className="sr-only" aria-live="polite">
        {selected ? `Holding ${selected.name}, ${selected.region}` : "The globe is turning"}
      </p>
    </>
  );
}

function SelectedPlace({ place, onRelease }: { place: Place; onRelease: () => void }) {
  return (
    <div className="mt-2">
      <h2 className="font-display text-2xl leading-tight text-fg">{place.name}</h2>
      <p className="text-sm text-muted">{place.region}</p>
      <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-fg">{place.note}</p>
      <p className="mt-2 text-xs tracking-wide text-muted tabular-nums">{formatCoord(place.lat, place.lon)}</p>
      <button
        type="button"
        onClick={onRelease}
        className="mt-3 inline-flex min-h-11 items-center rounded-full border border-primary/40 px-4 text-sm text-primary"
      >
        Let it drift
      </button>
    </div>
  );
}
