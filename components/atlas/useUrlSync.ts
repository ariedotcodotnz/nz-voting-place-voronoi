"use client";

import { useEffect, useRef } from "react";
import { parseUrlState, serialiseUrlState } from "@/lib/atlas/url";
import { urlSlice, useAtlas } from "@/lib/atlas/store";

const currentUrlState = () => parseUrlState(window.location.search + window.location.hash);

/** Two-way sync between the store and the URL (settings in the query string,
 *  map position and selection in the fragment; see lib/atlas/url.ts). The URL
 *  is read once on mount (deep links) and then rewritten with replaceState,
 *  debounced, so the browser history is not flooded while panning.
 *  Back/forward, and editing the fragment by hand, re-apply it. */
export function useUrlSync(ready: boolean) {
  const applied = useRef(false);
  useEffect(() => {
    // Apply the deep link once; the listener below must be added on every run,
    // because Strict Mode removes it in a cleanup before replaying the effect.
    if (!applied.current) {
      applied.current = true;
      useAtlas.getState().set(currentUrlState());
    }
    const onPop = () => {
      const state = currentUrlState();
      useAtlas.getState().set(state);
      // The map reads the view only when it is created, so move it explicitly.
      if (state.view) useAtlas.getState().requestFlyTo(state.view);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  useEffect(() => {
    if (!ready) return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let last = "";
    const write = () => {
      const qs = serialiseUrlState(urlSlice(useAtlas.getState()));
      if (qs === last) return;
      last = qs;
      // The fragment belongs to the view state, so it is replaced (or cleared) too.
      window.history.replaceState(null, "", `${window.location.pathname}${qs}`);
    };
    const unsub = useAtlas.subscribe(() => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(write, 250);
    });
    write();
    return () => {
      unsub();
      if (timer) clearTimeout(timer);
    };
  }, [ready]);
}
