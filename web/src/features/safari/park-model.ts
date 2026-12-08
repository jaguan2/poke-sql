import { createSafariSession, restoreSafariSession } from "./model";
import { isParkDay, isParkExpedition, nextParkExpedition } from "./safari-rotation";
import type { SafariSession } from "./types";
import { writeLocal } from "../../shared/storage/local";

export function createParkSession(seed: number, day?: string): SafariSession {
  const park = nextParkExpedition(undefined, seed);
  if (isParkDay(day)) park.day = day;
  return { ...createSafariSession(park.habitats[0].id), park };
}
export function renewParkSession(session: SafariSession, day?: string): SafariSession {
  if (!session.park || session.encounter || session.park.round >= 999999) return session;
  const park = nextParkExpedition(session.park);
  if (isParkDay(day)) park.day = day;
  return { ...createSafariSession(park.habitats[0].id), park, catches: session.catches,
    lastCatch: session.lastCatch, playStyle: session.playStyle, bag: session.bag };
}
export function refreshParkDay(session: SafariSession, day: string): SafariSession {
  if (!session.park || !isParkDay(day)) return session;
  // Adopt a date on legacy saves without replacing their roster or unfinished query.
  if (!session.park.day) return { ...session, park: { ...session.park, day } };
  if (day <= session.park.day || session.encounter) return session;
  return renewParkSession(session, day);
}
export function loadParkSession(): SafariSession {
  try {
    const raw = localStorage.getItem("pokesql:park");
    let saved: unknown;
    try { saved = JSON.parse(raw ?? "null"); }
    catch { writeLocal("park-backup", { raw }); saved = null; }
    const session = restoreSafariSession(saved);
    if (session?.park && isParkExpedition(session.park)) return session;
    if (saved !== null) writeLocal("park-backup", saved);
  } catch { /* A new expedition can still run when storage is unavailable. */ }
  return createParkSession(crypto.getRandomValues(new Uint32Array(1))[0], new Date().toISOString().slice(0, 10));
}
