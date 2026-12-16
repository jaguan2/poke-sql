import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import type { GetManualChunk } from "rollup";

/** Keep shared helpers out of side-effectful page/worker entry modules. Without
 * this, a deferred chunk can import the entry again (notably in WebKit workers).
 * Only the intersection is eager: editor/screen-only dependencies stay deferred. */
function sharedStartupChunk(name: string): GetManualChunk {
  let shared: Set<string> | undefined;
  return (id, graph) => {
    if (!shared) {
      const initial = new Set<string>(), deferred = new Set<string>();
      const visit = (id: string, seen: Set<string>) => {
        const info = graph.getModuleInfo(id);
        if (!info || info.isExternal || seen.has(id)) return;
        seen.add(id);
        for (const dependency of info.importedIds) visit(dependency, seen);
      };
      for (const module of graph.getModuleIds()) if (graph.getModuleInfo(module)?.isEntry) visit(module, initial);
      for (const module of initial) {
        for (const dependency of graph.getModuleInfo(module)!.dynamicallyImportedIds) visit(dependency, deferred);
      }
      shared = new Set([...initial].filter(module => deferred.has(module) && !graph.getModuleInfo(module)?.isEntry));
    }
    return shared.has(id) ? name : undefined;
  };
}

export default defineConfig({
  base: "./",
  plugins: [react()],
  build: {
    modulePreload: {
      // Failed modulepreload requests stay poisoned across reload in WebKit
      // (bugs.webkit.org/270357). Use native imports for deferred JS; await CSS.
      resolveDependencies: (_file, dependencies, context) => context.hostType === "js"
        ? dependencies.filter(file => file.endsWith(".css")) : dependencies,
    },
    rollupOptions: { output: { manualChunks: sharedStartupChunk("startup-shared"), onlyExplicitManualChunks: true } },
  },
  worker: { format: "es", rollupOptions: { output: { manualChunks: sharedStartupChunk("worker-shared"), onlyExplicitManualChunks: true } } },
});
