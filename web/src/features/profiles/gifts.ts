import { scope } from "../../shared/storage/account";
import { useEffect, useState } from "react";
import { readLocal, writeLocal } from "../../shared/storage/local";

export interface Gift {
  id: string;
  title: string;
  message: string;
  starts?: string;
  ends?: string;
}

// Keep past entries so previously claimed titles remain available.
export const gifts: readonly Gift[] = [
  { id: "welcome-v1", title: "Field Researcher", message: "Welcome to PokéSQL! Wear this title on your Trainer ID as you discover new routes and write your first queries." },
];

export function available(gift: Gift, day: string) {
  return (!gift.starts || day >= gift.starts) && (!gift.ends || day < gift.ends);
}

function readRewards() {
  const claimed = gifts.filter(gift => readLocal("gift:" + gift.id, false, (v): v is boolean => typeof v === "boolean"));
  const selected = readLocal("gift-title", "", (v): v is string => typeof v === "string");
  return { claimed, equipped: claimed.find(gift => gift.id === selected) };
}

export function useGifts(today: string) {
  const [rewards, setRewards] = useState(readRewards);
  const [error, setError] = useState("");
  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (!event.key || event.key.startsWith(scope + "pokesql:gift")) setRewards(readRewards());
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  const pending = gifts.filter(gift => !rewards.claimed.includes(gift) && available(gift, today));
  function save(key: string, value: string | boolean) {
    if (!writeLocal(key, value)) {
      setError("Could not save the gift on this device. Check browser storage and try again.");
      return;
    }
    setError("");
    setRewards(readRewards());
  }
  function claim(gift: Gift) {
    if (!pending.includes(gift)) return;
    if (!available(gift, new Date().toISOString().slice(0, 10))) {
      setError("This gift is no longer available.");
      return;
    }
    // The receipt itself unlocks the title. A repeated write cannot add a second reward.
    save("gift:" + gift.id, true);
  }
  function equip(gift: Gift) {
    if (rewards.claimed.includes(gift)) save("gift-title", rewards.equipped === gift ? "" : gift.id);
  }
  return { ...rewards, pending, error, claim, equip };
}
