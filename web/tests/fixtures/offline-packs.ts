import { expect, type Page } from '@playwright/test';

/** Exercise the same service-worker command as Settings before offline gameplay. */
export async function downloadOfflinePacks(page: Page, ids: string[]) {
  await expect(page.getByText('SQL available offline', { exact: true })).toBeVisible({ timeout: 30000 });
  await page.evaluate(async ids => {
    for (const id of ids) await new Promise<void>((resolve, reject) => {
      const channel = new MessageChannel();
      channel.port1.onmessage = event => {
        if (event.data.progress) return;
        channel.port1.close();
        if (event.data.error) reject(new Error(event.data.error)); else resolve();
      };
      navigator.serviceWorker.controller!.postMessage({ action: 'download-pack', id }, [channel.port2]);
    });
  }, ids);
}
