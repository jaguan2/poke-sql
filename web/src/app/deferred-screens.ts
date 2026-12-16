import { lazy } from "react";

const editorModule = () => import("./components/SqlEditor");
// Fetch the editor while SQLite initializes, rather than adding a later waterfall.
// A failed preload is reported by the screen boundary when the editor renders.
export function preloadEditor() { void editorModule().catch(() => {}); }
export const SqlEditor = lazy(() => editorModule().then(m => ({ default: m.SqlEditor })));
export const GameControllers = lazy(() => import("./GameControllers"));
export const GameScreen = lazy(() => import("./GameScreen"));
export const PersonalPokedex = lazy(() => import("../features/pokedex/PersonalPokedex").then(m => ({ default: m.PersonalPokedex })));
export const PCBoxes = lazy(() => import("../features/pc/PCBoxes").then(m => ({ default: m.PCBoxes })));
export const Profiles = lazy(() => import("../features/profiles/Profiles").then(m => ({ default: m.Profiles })));
export const Settings = lazy(() => import("../features/profiles/Settings").then(m => ({ default: m.Settings })));
export const PracticeCatalog = lazy(() => import("../features/practice/PracticeCatalog").then(m => ({ default: m.PracticeCatalog })));
export const WorkspaceLibrary = lazy(() => import("./components/WorkspaceLibrary").then(m => ({ default: m.WorkspaceLibrary })));
export const MysteryPanel = lazy(() => import("../features/mystery/PokemonMystery").then(m => ({ default: m.MysteryPanel })));
export const MysteryNotebook = lazy(() => import("../features/mystery/PokemonMystery").then(m => ({ default: m.MysteryNotebook })));
