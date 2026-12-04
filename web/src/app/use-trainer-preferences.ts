import { useEffect, useState } from "react";
import { readLocal, writeLocal } from "../shared/storage/local";
import ballThemes from "../shared/pokemon/ball-themes.json" with { type: "json" };
import { isTrainerId, isTrainerName, MAX_TRAINER_NAME } from "../shared/trainer/profile";
import type { TrainerId } from "../shared/trainer/profile";
import { createTrainerIdentity, isTrainerIdentity } from "../shared/trainer/identity";
import { isSafariFleeLimit } from "../features/safari/model";
import type { SafariFleeLimit } from "../features/safari/types";

const isBallTheme = (value: unknown): value is string => typeof value === "string" && ballThemes.some(theme => theme.id === value);
const isBoolean = (value: unknown): value is boolean => typeof value === "boolean";

/** Owns trainer preferences, their validation, persistence and document theme. */
export function useTrainerPreferences() {
  const [ballTheme, setBallTheme] = useState(() => readLocal("ball-theme", "poke-ball", isBallTheme));
  const [trainer, setTrainer] = useState<TrainerId>(() => readLocal("trainer", "red", isTrainerId));
  const [trainerName, setTrainerName] = useState(() => readLocal("trainer-name", "", isTrainerName));
  const [trainerIdentity] = useState(() => readLocal("trainer-id", createTrainerIdentity(), isTrainerIdentity));
  const [autocomplete, setAutocomplete] = useState(() => readLocal("autocomplete", true, isBoolean));
  const [skipIntroductions, setSkipIntroductions] = useState(() => readLocal("skip-introductions", false, isBoolean));
  const [skipCaptures, setSkipCaptures] = useState(() => readLocal("skip-captures", false, isBoolean));
  const [musicEnabled, setMusicEnabled] = useState(() => readLocal("music-enabled", true, isBoolean));
  const [safariFleeAfter, setSafariFleeAfter] = useState<SafariFleeLimit>(() => readLocal("safari-flee-after", null, isSafariFleeLimit));
  const [profileSaveError, setProfileSaveError] = useState(false);

  useEffect(() => { if (!writeLocal("trainer-id", trainerIdentity)) setProfileSaveError(true); }, [trainerIdentity]);
  useEffect(() => {
    document.documentElement.dataset.ballTheme = ballTheme;
    return () => { delete document.documentElement.dataset.ballTheme; };
  }, [ballTheme]);
  useEffect(() => {
    document.documentElement.dataset.skipIntroductions = String(skipIntroductions);
    document.documentElement.dataset.skipCaptures = String(skipCaptures);
    return () => { delete document.documentElement.dataset.skipIntroductions; delete document.documentElement.dataset.skipCaptures; };
  }, [skipIntroductions, skipCaptures]);

  const changeTheme = (theme: string) => {
    setBallTheme(theme);
    if (!writeLocal("ball-theme", theme)) setProfileSaveError(true);
  };
  const changeAutocomplete = (enabled: boolean) => {
    setAutocomplete(enabled);
    if (!writeLocal("autocomplete", enabled)) setProfileSaveError(true);
  };
  const changeTrainer = (id: TrainerId) => {
    setTrainer(id);
    if (!writeLocal("trainer", id)) setProfileSaveError(true);
  };
  const changeTrainerName = (name: string) => {
    const value = name.slice(0, MAX_TRAINER_NAME);
    setTrainerName(value);
    if (!writeLocal("trainer-name", value)) setProfileSaveError(true);
  };
  const changeSafariFleeAfter = (limit: SafariFleeLimit) => {
    setSafariFleeAfter(limit);
    if (!writeLocal("safari-flee-after", limit)) setProfileSaveError(true);
  };
  const changeSkipIntroductions = (enabled: boolean) => { setSkipIntroductions(enabled); if (!writeLocal("skip-introductions", enabled)) setProfileSaveError(true); };
  const changeSkipCaptures = (enabled: boolean) => { setSkipCaptures(enabled); if (!writeLocal("skip-captures", enabled)) setProfileSaveError(true); };
  const changeMusicEnabled = (enabled: boolean) => { setMusicEnabled(enabled); if (!writeLocal("music-enabled", enabled)) setProfileSaveError(true); };
  return { ballTheme, trainer, trainerName, trainerIdentity, autocomplete, safariFleeAfter, skipIntroductions, skipCaptures, musicEnabled, profileSaveError,
    actions: { changeTheme, changeAutocomplete, changeTrainer, changeTrainerName, changeSafariFleeAfter, changeSkipIntroductions, changeSkipCaptures, changeMusicEnabled } };
}
