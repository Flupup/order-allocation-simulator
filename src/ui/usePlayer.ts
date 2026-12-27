import { useEffect, useState, useSyncExternalStore } from "react";
import { createPlayer } from "./player";

export function usePlayer(duration: number) {
  const [player] = useState(() => createPlayer(duration));
  const state = useSyncExternalStore(player.subscribe, player.getState);

  useEffect(() => {
    const pauseWhenHidden = () => document.hidden && player.pause();
    document.addEventListener("visibilitychange", pauseWhenHidden);
    return () => {
      document.removeEventListener("visibilitychange", pauseWhenHidden);
      player.pause();
    };
  }, [player]);

  return { player, state };
}

const CALM = "(prefers-reduced-motion: reduce)";
const watchCalm = (onChange: () => void) => {
  const query = window.matchMedia(CALM);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
};

/** True for visitors who asked their device for less motion. */
export const useCalm = () => useSyncExternalStore(watchCalm, () => window.matchMedia(CALM).matches);
