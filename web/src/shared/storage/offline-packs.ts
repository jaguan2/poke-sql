export interface OfflinePack { id: string; title: string; bytes: number; version: string; installed: boolean }
interface PackReply { packs: OfflinePack[] }

export async function offlinePacks(id?: string, progress?: (done: number, total: number) => void): Promise<OfflinePack[]> {
  const worker = navigator.serviceWorker?.controller;
  if (!worker) throw new Error("Offline files are still preparing. Retry when SQL is available offline.");
  return new Promise((resolve, reject) => {
    const channel = new MessageChannel();
    let timer: ReturnType<typeof setTimeout>;
    const close = () => { clearTimeout(timer); channel.port1.close(); };
    const arm = () => { clearTimeout(timer); timer = setTimeout(() => { close(); reject(new Error("The download stopped responding. Retry when online.")); }, 120000); };
    channel.port1.onmessage = (event: MessageEvent<Partial<PackReply> & { error?: string; progress?: { done: number; total: number } }>) => {
      if (event.data.progress) { arm(); progress?.(event.data.progress.done, event.data.progress.total); return; }
      close();
      if (event.data.error || !event.data.packs) reject(new Error(event.data.error ?? "Could not read offline downloads."));
      else resolve(event.data.packs);
    };
    arm();
    try { worker.postMessage({ action: id ? 'download-pack' : 'packs', id }, [channel.port2]); }
    catch (error) { close(); reject(error); }
  });
}
