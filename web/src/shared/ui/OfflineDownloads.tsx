import { accountId } from "../storage/account";
import { useEffect, useState } from "react";
import { offlinePacks, type OfflinePack } from "../storage/offline-packs";
import { errorMessage } from "../error-message";

const mb = (bytes: number) => `${(bytes / 1_000_000).toFixed(1)} MB`;
export function OfflineDownloads() {
  return accountId ? null : <StandaloneDownloads />;
}

function StandaloneDownloads() {
  const [packs, setPacks] = useState<OfflinePack[]>([]), [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState(""), [usage, setUsage] = useState("");
  const refresh = async () => {
    try { setPacks(await offlinePacks()); setMessage(""); }
    catch (error) { setMessage(errorMessage(error, "Offline downloads are unavailable.")); }
    const estimate = await navigator.storage?.estimate?.().catch(() => undefined);
    if (estimate) setUsage(`${mb(estimate.usage ?? 0)} used${estimate.quota ? ` of approximately ${mb(estimate.quota)}` : ""}`);
  };
  useEffect(() => {
    if (location.protocol === 'pokesql:') return;
    void refresh();
    navigator.serviceWorker?.addEventListener('controllerchange', refresh);
    return () => navigator.serviceWorker?.removeEventListener('controllerchange', refresh);
  }, []);
  if (location.protocol === 'pokesql:') return <section className="profile-section"><h3>Offline files</h3><p>All regions and music are included in this Windows download.</p></section>;
  const download = async (id: string) => {
    setBusy(id); setMessage("Downloading…");
    try { setPacks(await offlinePacks(id, (done, total) => setMessage(`Downloading: ${done} / ${total} files`))); setMessage("Download complete."); }
    catch (error) { setMessage(errorMessage(error, "Download failed. Retry when online.")); }
    finally { setBusy(null); }
  };
  return <section className="profile-section" aria-label="Offline downloads">
    <h3>Offline downloads</h3><p>SQL works offline after its files finish preparing. Download regions and music for offline exploration.</p>
    {packs.map(pack => <div className="autocomplete-setting" key={pack.id}><span><strong>{pack.title}</strong><small>{mb(pack.bytes)} · {pack.installed ? "Available offline" : "Online only"}</small></span>
      {pack.id !== 'core' && !pack.installed && <button className="btn" disabled={busy !== null} onClick={() => void download(pack.id)}>Download {pack.title}</button>}</div>)}
    <p role="status">{message}</p><p>{usage}</p>
    <button className="btn" disabled={busy !== null} onClick={() => void refresh()}>Refresh downloads</button>{" "}
    <button className="btn" onClick={async () => {
      try { setMessage(await navigator.storage?.persist?.() ? "Persistent storage enabled. Keep an exported copy of your trainer save too." : "Persistent storage was not granted. Keep an exported copy of your trainer save."); }
      catch { setMessage("Persistent storage is unavailable. Keep an exported copy of your trainer save."); }
    }}>Keep data on this device</button>
  </section>;
}
