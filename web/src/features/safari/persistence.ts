import { createAdventureSession, restoreSafariSession } from "./model";

export function loadSafariSession() {
  try {
    return restoreSafariSession(JSON.parse(localStorage.getItem("pokesql:safari") ?? "null")) ?? createAdventureSession();
  } catch { return createAdventureSession(); }
}
