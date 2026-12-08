import { useLayoutEffect, useRef } from "react";
import type { FieldMessage } from "./field-interactions";
import "./FieldDialogue.css";

export function FieldDialogue({ message, onClose, confirm }: { message: FieldMessage; onClose: () => void;
  confirm?: { label: string; action: () => void } }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const finished = useRef(false);
  const finish = (action = onClose) => {
    if (finished.current) return;
    finished.current = true;
    dialog.current?.close();
    action();
  };
  useLayoutEffect(() => {
    const node = dialog.current!;
    finished.current = false;
    node.showModal();
    return () => { finished.current = true; if (node.open) node.close(); };
  }, []);
  return <dialog ref={dialog} className="field-dialogue" aria-label={message.title}
    onCancel={event => { event.preventDefault(); finish(); }}
    onClose={() => { if (!dialog.current?.open) finish(); }}>
    <h3>{message.title}</h3><p>{message.text}</p>
    <div className="field-dialogue-actions">
      {confirm && <button type="button" className="btn btn-primary" onClick={() => finish(confirm.action)}>{confirm.label}</button>}
      <button type="button" className="btn" onClick={() => finish()}>{confirm ? "Cancel" : "Close"}</button>
    </div>
  </dialog>;
}
