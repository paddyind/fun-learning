"use client";

import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { DEMO_SCENES } from "@/lib/demo";
import { DemoScreenView } from "@/components/demo/DemoScreens";

const SCENE_MS = 7000;

/** Auto-playing walk-through of the app, like a short video. `?play=1` starts it. */
export default function DemoTour({ autoStart = false }: { autoStart?: boolean }) {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(autoStart);
  const scene = DEMO_SCENES[index];
  const last = DEMO_SCENES.length - 1;

  useEffect(() => {
    if (!playing) return;
    const t = setTimeout(() => {
      if (index === last) setPlaying(false);
      else setIndex(index + 1);
    }, SCENE_MS);
    return () => clearTimeout(t);
  }, [playing, index, last]);

  const go = (i: number) => setIndex(Math.max(0, Math.min(last, i)));

  return (
    <section aria-label="Product tour" className="rounded-[2.5rem] bg-brand-light/10 p-6 ring-1 ring-line sm:p-8">
      <div className="grid items-center gap-8 md:grid-cols-2">
        <div>
          <p className="font-heading text-sm font-bold uppercase tracking-wide text-brand">
            {index + 1} of {DEMO_SCENES.length}
          </p>
          <h2 key={scene.title} className="mt-2 font-heading text-3xl font-bold text-foreground motion-safe:animate-[fadeIn_300ms_ease-out]">
            {scene.title}
          </h2>
          <p className="mt-3 text-lg text-muted">{scene.caption}</p>

          <div className="mt-6 flex items-center gap-3">
            <button
              type="button"
              onClick={() => go(index - 1)}
              disabled={index === 0}
              aria-label="Previous"
              className="flex h-12 w-12 items-center justify-center rounded-full bg-surface ring-1 ring-line disabled:opacity-40"
            >
              <ChevronLeft size={22} />
            </button>
            <button
              type="button"
              onClick={() => {
                if (!playing && index === last) setIndex(0);
                setPlaying(!playing);
              }}
              className="flex h-14 items-center gap-2 rounded-full bg-brand px-6 font-heading font-bold text-white shadow"
            >
              {playing ? <Pause size={20} /> : <Play size={20} />}
              {playing ? "Pause" : index === last ? "Watch again" : "Play tour"}
            </button>
            <button
              type="button"
              onClick={() => go(index + 1)}
              disabled={index === last}
              aria-label="Next"
              className="flex h-12 w-12 items-center justify-center rounded-full bg-surface ring-1 ring-line disabled:opacity-40"
            >
              <ChevronRight size={22} />
            </button>
          </div>

          <div className="mt-6 flex gap-2">
            {DEMO_SCENES.map((s, i) => (
              <button
                key={s.title}
                type="button"
                onClick={() => go(i)}
                aria-label={s.title}
                className={`h-2 flex-1 rounded-full transition-colors duration-300 ${i <= index ? "bg-brand" : "bg-line"}`}
              />
            ))}
          </div>
        </div>

        <div key={scene.screen} className="motion-safe:animate-[fadeIn_300ms_ease-out]">
          <DemoScreenView screen={scene.screen} />
        </div>
      </div>
    </section>
  );
}
