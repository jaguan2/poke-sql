import { useState, useSyncExternalStore } from "react";
import type { Root } from "react-dom/client";
import { scope } from "../shared/storage/account";
import { flush, leaveHosted, saveStatus, startSync, subscribe, type Choice } from "./hosted-save";

function SaveChoice({ data, select }: { data: Choice; select: (choice: "local" | "server") => void }) {
  const [done, setDone] = useState(false);
  const { legacy, local, remote } = data;
  function download(which: "local" | "server") {
    const blob = new Blob([JSON.stringify(which === "local" ? local : remote)], { type: "application/json" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "pokesql-" + which + "-backup.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10000);
  }
  function use(which: "local" | "server") {
    if (!legacy && !window.confirm(which === "server"
      ? "Replace this browser’s progress with the server save?"
      : "Replace the server save with this browser’s progress on all devices?")) return;
    setDone(true);
    select(which);
  }
  if (done) return <div className="load-screen" role="status">Preparing your save…</div>;
  function option(which: "local" | "server") {
    const save = which === "local" ? local : remote;
    const title = which === "local" ? "This browser" : "Server save";
    return <section>
      <h2>{title}</h2>
      <p>{which === "local" ? "Stored on this device" : new Date(data.updated).toLocaleString()}</p>
      <p>{save.collection?.captures.length ?? 0} Pokémon · {save.workspace ? "Saved database" : "Original database"}</p>
      <button className="btn btn-primary" onClick={() => use(which)}>
        {legacy ? "Sync this save" : which === "local" ? "Use this browser’s save" : "Use server save"}
      </button>
      <button className="btn" onClick={() => download(which)}>Download {which} backup</button>
    </section>;
  }
  return <main className="load-screen sync-choice">
    <h1>{legacy ? "Bring your progress to this server" : "Choose which save to keep"}</h1>
    <p>{legacy ? "This browser has an existing save. Syncing stores your game, PC, SQL drafts, history and database edits on your account."
      : "This browser and the server have different progress. The selected save replaces the other one. Download a copy first if you want to keep both."}</p>
    <div className="save-choices">
      {!legacy && option("server")}
      {option("local")}
    </div>
    <a href="/account">Back to account</a>
  </main>;
}

export async function openHosted(root: Root, mount: () => void) {
  root.render(<main className="load-screen" role="status">Loading your server save…</main>);
  try {
    if (!navigator.locks || !crypto.subtle) throw Error("Open this server over HTTPS or localhost to sync safely.");
    await navigator.locks.request(scope + "play", { ifAvailable: true }, async lock => {
      if (!lock) throw Error("Close the other PokéSQL tab for this account, then retry.");
      await startSync(data => new Promise(resolve => root.render(<SaveChoice data={data} select={resolve} />)));
      mount();
      // Only one tab can hydrate or modify this account's local mirror at a time.
      await new Promise<void>(resolve => window.addEventListener("pagehide", () => resolve(), { once: true }));
    });
  } catch (error) {
    root.render(<main className="load-screen sync-choice">
      <h1>Couldn’t open your save</h1>
      <p role="alert">{error instanceof Error ? error.message : "Check your connection and browser storage."}</p>
      <button className="btn btn-primary" onClick={() => location.reload()}>Try again</button>
      <a href="/account">Back to account</a>
    </main>);
  }
}

export function ServerStatus() {
  const { state, text } = useSyncExternalStore(subscribe, saveStatus);
  if (state === "saved" || state === "saving") return <span role="status">{text}</span>;
  return <button className="sync-action" onClick={() => {
    if (state === "conflict") leaveHosted();
    else void flush();
  }}>{text}</button>;
}

export function AccountLink({ busy }: { busy: boolean }) {
  return <a className="btn btn-secondary" aria-disabled={busy} href="/account" onClick={async event => {
    event.preventDefault();
    if (busy) return;
    if (await flush() || window.confirm("Changes are still local. Leave now and sync from this browser later?"))
      leaveHosted("/account");
  }}>Account</a>;
}
