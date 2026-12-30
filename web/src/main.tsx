import React from "react";
import ReactDOM from "react-dom/client";
import { accountId } from "./shared/storage/account";
import { checkRevision } from "./app/hosted-save";
import { openHosted } from "./app/HostedSave";
import App from "./app/App";

if (accountId) {
  // Revalidate pages restored by Back and tabs left open during a user switch.
  const checkSession = async () => {
    try {
      const response = await fetch("/api/session", { cache: "no-store" });
      if (!response.ok) return;
      const session = await response.json();
      if (session.user?.id !== accountId) location.replace("/account");
      else checkRevision(session.revision);
    } catch { /* A network interruption should not discard unsaved SQL. */ }
  };
  window.addEventListener("pageshow", event => { if (event.persisted) location.reload(); });
  window.addEventListener("focus", checkSession);
}

const root = ReactDOM.createRoot(document.getElementById("root")!);
const mount = () => root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

const admin = document.querySelector<HTMLMetaElement>('meta[name="admin-account"]')?.content;
if (admin) {
  document.title = "Trainers · PokéSQL";
  root.render(<main className="load-screen">Loading trainers…</main>);
  void import("./app/Admin").then(({ Admin }) => root.render(<Admin username={admin} />))
    .catch(() => root.render(<main className="load-screen">Dashboard unavailable. <a href="/account">Retry</a></main>));
  window.addEventListener("pageshow", event => { if (event.persisted) location.reload(); });
} else if (accountId) void openHosted(root, mount);
else mount();
