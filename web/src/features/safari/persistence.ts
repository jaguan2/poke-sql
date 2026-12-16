import { restoreSafariSession } from "./model";
import { readSave } from "../../shared/storage/save-recovery";

export const readSafariSave = () => readSave("safari", restoreSafariSession, 3);
