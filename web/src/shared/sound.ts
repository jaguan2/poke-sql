import { createContext, useContext, useState } from "react";
import { readLocal, writeLocal } from "./storage/local";

const level = (v: unknown): v is number => typeof v === "number" && v >= 0 && v <= 1;
const flag = (v: unknown): v is boolean => typeof v === "boolean";

export function useSoundSettings() {
  const [master, setMaster] = useState(() => readLocal("master-volume", 1, level));
  const [effects, setEffects] = useState(() => readLocal("effects-volume", 1, level));
  const [enabled, setEnabled] = useState(() => readLocal("safari-sounds", false, flag));
  const [saveError, setSaveError] = useState(false);
  function save(key: string, value: number | boolean) {
    if (!writeLocal(key, value)) setSaveError(true);
  }
  return {
    master, effects, enabled, saveError, output: enabled ? master * effects : 0,
    changeMaster(value: number) { setMaster(value); save("master-volume", value); },
    changeEffects(value: number) { setEffects(value); save("effects-volume", value); },
    toggle(value: boolean) { setEnabled(value); save("safari-sounds", value); },
  };
}

export const SoundContext = createContext<ReturnType<typeof useSoundSettings> | null>(null);
export function useSounds() {
  const settings = useContext(SoundContext);
  if (!settings) throw Error("Missing sound settings");
  return settings;
}

const cues = {
  encounter: "sounds/encounter.wav", caught: "sounds/caught.wav",
  bag: "sounds/bag-open.wav", flute: "travel/flute.wav",
};
export function playEffect(cue: keyof typeof cues, volume: number) {
  if (!volume) return;
  const audio = new Audio(import.meta.env.BASE_URL + "safari/" + cues[cue]);
  audio.volume = volume;
  void audio.play().catch(() => {});
  return () => audio.pause();
}
