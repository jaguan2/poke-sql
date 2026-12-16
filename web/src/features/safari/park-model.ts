import { createSafariSession, restoreSafariSession } from "./model";
import { isParkDay, isParkExpedition, nextParkExpedition } from "./safari-rotation";
import type { SafariSession } from "./types";
import { readSave } from "../../shared/storage/save-recovery";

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
export const readParkSave = () => readSave("park", value => {
  const session = restoreSafariSession(value);
  return session?.park && isParkExpedition(session.park) ? session : null;
}, 3);
