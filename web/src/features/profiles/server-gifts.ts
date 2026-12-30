import { useEffect, useRef, useState } from "react";
import { accountId } from "../../shared/storage/account";
import { validDelivery, type Delivery } from "../../shared/gift-catalog";

interface Entry { reward: Delivery; expires: string | null; received: boolean }
const headers = { "X-Trainer": accountId ?? "", "Content-Type": "application/json" };

export function useServerGifts(open: boolean, claims: { id: string }[]) {
  const [entries, update] = useState<Entry[]>([]);
  const [version, refresh] = useState(0);
  const [busy, lock] = useState(false);
  const [loading, wait] = useState(!!accountId);
  const [error, fail] = useState("");
  const [status, report] = useState("");
  const known = useRef<Set<string> | null>(null);
  const [arrival, announce] = useState<Delivery[]>([]);
  useEffect(() => {
    if (!arrival.length) return;
    const timer = window.setTimeout(() => announce([]), 12000);
    return () => window.clearTimeout(timer);
  }, [arrival]);

  useEffect(() => {
    if (!accountId || busy) return;
    if (open) announce([]);
    const controller = new AbortController();
    let running = false;
    let timer: number;
    async function check(background: boolean) {
      if (running || controller.signal.aborted) return;
      window.clearTimeout(timer);
      running = true;
      const pendingOnly = background && known.current !== null;
      if (!background) wait(true);
      try {
        const response = await fetch(pendingOnly ? "/api/gifts?pending=1" : "/api/gifts", {
          headers, signal: AbortSignal.any([controller.signal, AbortSignal.timeout(10000)]),
        });
        if (!response.ok) throw Error();
        const rows: Entry[] = await response.json();
        if (controller.signal.aborted) return;
        const valid = rows.filter(row => validDelivery(row.reward));
        const available = valid.filter(row => !row.received).map(row => row.reward);
        const previous = known.current;
        known.current = new Set(available.map(g => g.id));
        if (previous && !open) {
          const fresh = available.filter(g => !previous.has(g.id));
          if (fresh.length) announce(fresh);
        }
        update(old => pendingOnly ? [...valid, ...old.filter(row => row.received)] : valid);
        if (!pendingOnly) fail("");
      } catch {
        if (!background && !controller.signal.aborted) fail("Couldn’t load server gifts. Check your connection and try again.");
      } finally {
        running = false;
        if (!controller.signal.aborted) {
          wait(false);
          timer = window.setTimeout(resume, 15000);
        }
      }
    }
    function resume() {
      if (!document.hidden && navigator.onLine) void check(true);
    }
    if (open || !known.current) void check(false);
    else timer = window.setTimeout(resume, 15000);
    document.addEventListener("visibilitychange", resume);
    window.addEventListener("online", resume);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", resume);
      window.removeEventListener("online", resume);
    };
  }, [version, open, busy]);

  async function receive(request: { code: string } | { id: string }) {
    lock(true);
    report("");
    try {
      const response = await fetch("/api/gifts/claim", { method: "POST", headers, body: JSON.stringify(request) });
      const result = await response.json();
      if (!response.ok) { report(result.error); return; }
      if (!validDelivery(result)) throw Error();
      update(old => [{ reward: result, received: true, expires: null }, ...old.filter(e => e.reward.id !== result.id)]);
      return result as Delivery;
    } catch { report("Delivery interrupted. Check for gifts to recover a pending claim."); }
    finally { lock(false); }
  }
  const pending = entries.filter(e => !claims.some(c => c.id === e.reward.id));
  const notifications = open ? [] : arrival.filter(g => pending.some(e => !e.received && e.reward.id === g.id));
  return { notifications, dismiss: () => announce([]), pending, busy, loading, error, status, receive, refresh: () => { report(""); refresh(n => n + 1); } };
}
