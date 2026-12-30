import { accountId } from "./storage/account";
/** Activation alone does not mean this page is controlled. Wait for both
 * lifecycle events before promising that an offline reload is ready. */
export function prepareOffline(onStatus: (status: string) => void): () => void {
  let disposed = false;
  const report = (text: string) => { if (!disposed) onStatus(text); };
  if (accountId) return () => { disposed = true; };
  if (location.protocol === "pokesql:") { report("Available offline"); return () => { disposed = true; }; }
  if (!import.meta.env.PROD) { report("Development mode"); return () => { disposed = true; }; }
  if (!("serviceWorker" in navigator)) { report("Offline caching unavailable"); return () => { disposed = true; }; }

  const workers = navigator.serviceWorker;
  const watched = new Map<ServiceWorker, () => void>();
  let registration: ServiceWorkerRegistration | undefined;
  let failed = false;
  const watch = (worker: ServiceWorker | null) => {
    if (!worker || watched.has(worker)) return;
    if (worker.state === "redundant") { failed = true; return; }
    const changed = () => {
      if (worker.state === "redundant") {
        failed = true;
        worker.removeEventListener("statechange", changed);
        watched.delete(worker);
      }
      refresh();
    };
    watched.set(worker, changed);
    worker.addEventListener("statechange", changed);
  };
  const refresh = () => {
    if (disposed || !registration) return;
    const { active, installing, waiting } = registration;
    const controller = workers.controller;
    for (const worker of [active, installing, waiting, controller]) watch(worker);
    if (waiting && active) report("Update ready — reopen all PokéSQL tabs");
    else if (active && controller === active && active.state === "activated") report("SQL available offline");
    else if (failed) report("Offline download failed — reload to retry");
    else if (active?.state === "activated" && !installing) report("Reload to enable offline access");
    else report("Preparing offline access…");
  };
  const updateFound = () => { failed = false; refresh(); };
  report("Preparing offline access…");
  workers.addEventListener("controllerchange", refresh);
  workers.register(`${import.meta.env.BASE_URL}sw.js`).then(result => {
    if (disposed) return;
    registration = result;
    registration.addEventListener("updatefound", updateFound);
    refresh();
  }).catch(() => report("Offline download failed — reload to retry"));
  return () => {
    disposed = true;
    workers.removeEventListener("controllerchange", refresh);
    registration?.removeEventListener("updatefound", updateFound);
    for (const [worker, changed] of watched) worker.removeEventListener("statechange", changed);
    watched.clear();
  };
}
