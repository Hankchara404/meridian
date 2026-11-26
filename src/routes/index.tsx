import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AtlasOverlay } from "@/components/globe/AtlasOverlay";
import { GlobeScene, type GlobeMode } from "@/components/globe/GlobeScene";

export const Route = createFileRoute("/")({ component: Home });

function Home() {
  const [ready, setReady] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mode, setMode] = useState<GlobeMode>("drift");

  useEffect(() => {
    setReady(true);
  }, []);

  return (
    <main className="relative h-dvh w-full overflow-hidden bg-bg text-fg">
      <div className="absolute inset-0" role="img" aria-label="Rotating globe with glowing place markers">
        {ready ? (
          <GlobeScene selectedId={selectedId} onSelect={setSelectedId} onMode={setMode} />
        ) : null}
      </div>
      <AtlasOverlay ready={ready} selectedId={selectedId} mode={mode} onSelect={setSelectedId} />
    </main>
  );
}
