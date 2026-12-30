import { useLayoutEffect, useRef } from "react";
import { localTeams, type LocalStage } from "../../shared/pokemon/kanto-battles";
import type { FieldMessage } from "./field-interactions";
import "./FieldDialogue.css";

export interface LocalChallenge { start: (stage: LocalStage) => void; beaten: ReadonlySet<string> }
export function FieldDialogue({ message, onClose, confirm, challenge }: { challenge?: LocalChallenge; message: FieldMessage; onClose: () => void;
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
  const stage = message.trainer;
  if (stage && challenge) {
    const [name, level] = localTeams.get(stage)!;
    const won = challenge.beaten.has(stage);
    message = { title:name, text:won ? "Good match! You’ve already earned my training reward." : `Ready to battle? My team trains at Lv. ${level}–${level+1}. Win 40 XP for your party.` };
    if (!won) confirm = { label:"Battle", action:() => { onClose(); challenge.start(stage); } };
  }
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
