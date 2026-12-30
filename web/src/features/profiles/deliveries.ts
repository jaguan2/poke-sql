import { useEffect, useState } from "react";
import pin from "../../shared/gift-key.json";
import { parseCatalog, type Catalog } from "../../shared/gift-catalog";
import { readLocal, writeLocal } from "../../shared/storage/local";

const feed = "https://raw.githubusercontent.com/jaguan2/poke-sql/gifts/catalog.json";
const cache = "gift-feed-v1";
const bytes = (s: string) => Uint8Array.from(atob(s), c => c.charCodeAt(0));

export async function verifyFeed(raw: string, publicKey = pin) {
  if (raw.length > 65536) throw Error("Oversized catalog");
  const { payload, signature } = JSON.parse(raw);
  const key = await crypto.subtle.importKey("spki", bytes(publicKey), "Ed25519", false, ["verify"]);
  if (typeof payload !== "string" || !await crypto.subtle.verify("Ed25519", key, bytes(signature), new TextEncoder().encode(payload)))
    throw Error("Invalid signature");
  return parseCatalog(payload);
}

async function cached() {
  const raw = readLocal(cache, "", (s): s is string => typeof s === "string");
  return raw ? verifyFeed(raw).catch(() => null) : null;
}

async function download(signal: AbortSignal) {
  const response = await fetch(location.protocol === "pokesql:" ? "/gift-feed" : feed, {
    signal, credentials: "omit", referrerPolicy: "no-referrer", redirect: "error", cache: "no-store",
  });
  if (!response.ok || !response.body) throw Error("Unavailable");
  const reader = response.body.getReader();
  const buffer = new Uint8Array(65536);
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return new TextDecoder("utf-8", { fatal: true }).decode(buffer.subarray(0, size));
    if (size + value.length > buffer.length) {
      await reader.cancel();
      throw Error("Oversized catalog");
    }
    buffer.set(value, size);
    size += value.length;
  }
}

export function useDeliveries(open: boolean) {
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [status, setStatus] = useState("");
  const [request, refresh] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    async function load() {
      const saved = await cached();
      if (signal.aborted) return;
      if (saved) setCatalog(saved);
      if (!open) return;
      setStatus("Checking for gifts…");
      try {
        const raw = await download(AbortSignal.any([signal, AbortSignal.timeout(8000)]));
        const next = await verifyFeed(raw);
        const prior = await cached();
        if (signal.aborted) return;
        if (prior && prior.revision > next.revision) throw Error("Older catalog");
        setCatalog(next);
        setStatus(writeLocal(cache, raw) ? "Gifts up to date." : "Gifts loaded. Offline storage unavailable.");
      } catch {
        if (!signal.aborted) setStatus(saved ? "Couldn’t refresh. Showing saved gifts." : "Couldn’t check for online gifts.");
      }
    }
    void load();
    return () => controller.abort();
  }, [open, request]);
  return { gifts: catalog?.gifts ?? [], status, loading: status === "Checking for gifts…", refresh: () => refresh(n => n + 1) };
}
