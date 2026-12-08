import { useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent, type RefObject } from "react";

interface Gesture { id: string; pointerId: number; x: number; y: number; active: boolean; element: HTMLButtonElement }
interface Drag { id: string; x: number; y: number; targetId: string | null }

/** Pointer gestures only preview a move. One validated command commits on drop. */
export function usePartyDrag(root: RefObject<HTMLElement>, ids: readonly string[], locked: boolean,
  onDrop: (id: string, targetId: string) => void) {
  const gesture = useRef<Gesture | null>(null), skipClick = useRef(false);
  const [drag, setDrag] = useState<Drag | null>(null);
  const cancel = useCallback(() => {
    const current = gesture.current; gesture.current = null;
    if (current?.active) skipClick.current = true;
    if (current?.element.hasPointerCapture(current.pointerId)) current.element.releasePointerCapture(current.pointerId);
    setDrag(null);
  }, []);
  useLayoutEffect(cancel, [ids, locked, cancel]);
  useEffect(() => {
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape") cancel(); };
    const visibility = () => { if (document.hidden) cancel(); };
    window.addEventListener("keydown", escape); window.addEventListener("blur", cancel);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      cancel(); window.removeEventListener("keydown", escape); window.removeEventListener("blur", cancel);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [cancel]);
  const targetAt = (x: number, y: number) => {
    const target = document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-party-id]");
    return target && root.current?.contains(target) ? target.dataset.partyId ?? null : null;
  };
  return { drag, cancel,
    consumeClick: () => { const skip = skipClick.current; skipClick.current = false; return skip; },
    start: (event: PointerEvent<HTMLButtonElement>, id: string) => {
      if (locked || gesture.current || !event.isPrimary || event.button !== 0) return;
      skipClick.current = false;
      gesture.current = { id, pointerId: event.pointerId, x: event.clientX, y: event.clientY, active: false, element: event.currentTarget };
      event.currentTarget.setPointerCapture(event.pointerId);
    },
    move: (event: PointerEvent<HTMLButtonElement>) => {
      const current = gesture.current;
      if (!current || current.pointerId !== event.pointerId) return;
      if (!current.active && Math.hypot(event.clientX - current.x, event.clientY - current.y) < 7) return;
      current.active = true; event.preventDefault();
      setDrag({ id: current.id, x: event.clientX, y: event.clientY, targetId: targetAt(event.clientX, event.clientY) });
    },
    end: (event: PointerEvent<HTMLButtonElement>) => {
      const current = gesture.current;
      if (!current || current.pointerId !== event.pointerId) return;
      const targetId = current.active ? targetAt(event.clientX, event.clientY) : null;
      if (current.active) event.preventDefault();
      cancel();
      if (targetId && targetId !== current.id && !locked) onDrop(current.id, targetId);
    },
    lost: (event: PointerEvent<HTMLButtonElement>) => { if (gesture.current?.pointerId === event.pointerId) cancel(); },
  };
}
