import { Component, Suspense, type ReactNode } from "react";

class ScreenErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    return this.state.failed ? <div className="notice" role="alert">
      <p>This screen could not load. Reload to try again.</p>
      <button className="btn" onClick={() => location.reload()}>Reload application</button>
    </div> : this.props.children;
  }
}

/** Navigation stays available if a screen's JS or stylesheet cannot load. */
export function DeferredScreen({ children }: { children: ReactNode }) {
  return <ScreenErrorBoundary><Suspense fallback={<p className="notice" role="status">Loading screen…</p>}>
    {children}
  </Suspense></ScreenErrorBoundary>;
}
