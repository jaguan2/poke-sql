import type { CaptureReceipt, Collection, CollectionCommand, LegacyImport, PCBox } from "./types";
import { isCaptureReceipt, WALLPAPERS } from "./validation";
import { isBattleRegion } from "../../shared/pokemon/battle-regions";
import { applyPartyCommand } from "./party-model";
import { individualValues } from "./individual-values";
import { activityXp } from "../../shared/pokemon/activity";
import { activeGift, candies, validDelivery } from "../../shared/gift-catalog";
import { legalMoves } from "../../shared/pokemon/moves";
import { currentPokemon, currentLevel, addTrainingXp, evolveCapture } from "./progression";
import { isTrainerVictory, trainerVictoryXp } from "../../shared/pokemon/trainer-victory";

const makeBox = (id: number): PCBox => ({ id, name: `Box ${id}`, wallpaper: WALLPAPERS[(id - 1) % WALLPAPERS.length].id });
export function createCollection(): Collection {
  return { schemaVersion: 2, captures: [], boxes: Array.from({ length: 64 }, (_, i) => makeBox(i + 1)), destinationBoxId: 1,
    featuredIds: [], partyIds: [], migrated: false, legacyRewardIds: [], legacyBackup: null };
}

export function deposit(collection: Collection, receipts: CaptureReceipt[]): Collection {
  if (!receipts.length) return collection;
  const captures = [...collection.captures];
  const boxes = [...collection.boxes];
  const ids = new Set([...captures.map(capture => capture.id), ...collection.legacyRewardIds]);
  const occupied = new Set(captures.map(capture => `${capture.boxId}:${capture.slot}`));
  const start = boxes.findIndex(box => box.id === collection.destinationBoxId);
  if (start < 0) throw new Error("This catch destination is unavailable.");
  const free: { boxId: number; slot: number }[] = [];
  for (let offset = 0; offset < boxes.length; offset++) {
    const box = boxes[(start + offset) % boxes.length];
    for (let slot = 0; slot < 30; slot++) if (!occupied.has(`${box.id}:${slot}`)) free.push({ boxId: box.id, slot });
  }
  let cursor = 0;
  let partyIds = collection.partyIds;
  const trainingXp = new Map<string, number>();
  for (const receipt of receipts) {
    if (!isCaptureReceipt(receipt)) throw new Error("This capture could not be verified.");
    if (ids.has(receipt.id)) continue;
    if (cursor === free.length) {
      const box = makeBox(boxes.length + 1); boxes.push(box);
      for (let slot = 0; slot < 30; slot++) free.push({ boxId: box.id, slot });
    }
    const placement = free[cursor++];
    captures.push({ ...receipt, ivs: individualValues(receipt), ...placement, nickname: "", favorite: false });
    if (receipt.activity) {
      trainingXp.set(receipt.id, trainingXp.get(receipt.id) ?? 0);
      for (const id of receipt.activity.partyIds) {
        if (!captures.some(capture => capture.id === id)) throw new Error("A training recipient is no longer owned. Your reward has been kept for retry.");
        trainingXp.set(id, (trainingXp.get(id) ?? 0) + activityXp(receipt.activity.kind));
      }
      if ((receipt.activity.kind === "oak" || receipt.activity.kind === "hoenn-birch" || receipt.activity.kind === "johto-elm") && partyIds.length < 6) partyIds = [...partyIds, receipt.id];
    }
    ids.add(receipt.id);
  }
  return { ...collection, boxes, partyIds, captures: captures.map(capture => trainingXp.has(capture.id) ? addTrainingXp(capture, trainingXp.get(capture.id)!) : capture) };
}

export function importLegacy(collection: Collection, legacy: LegacyImport): Collection {
  if (collection.migrated || legacy.backup === null) return collection;
  const importedSpecies = new Set<number>();
  const receipts = legacy.discoveries.filter(receipt => {
    if (importedSpecies.has(receipt.pokemon.id)) return false;
    importedSpecies.add(receipt.pokemon.id);
    return !collection.captures.some(capture => capture.pokemon.id === receipt.pokemon.id && capture.firstRecordedAt <= receipt.firstRecordedAt);
  });
  return { ...deposit(collection, receipts), migrated: true, legacyRewardIds: legacy.consumedIds, legacyBackup: legacy.backup };
}

export function applyCollectionCommand(collection: Collection, command: CollectionCommand): Collection {
  if (command.type === "claim-gift") {
    const g = command.gift;
    const at = new Date().toISOString();
    if (!validDelivery(g) || !activeGift(g, at.slice(0, 10))) throw new Error("This gift is unavailable.");
    const claims = collection.giftClaims ?? [];
    if (claims.some(c => c.id === g.id)) return collection;
    const items = collection.giftItems ?? { rare: 0, small: 0 };
    const p = g.pokemon;
    const receipt: CaptureReceipt | null = p ? {
      id: "gift:" + g.id, pokemon: p.profile, source: "gift", sources: [], level: p.level,
      shiny: p.shiny, ivs: p.ivs, ball: "poke-ball", caughtAt: at, firstRecordedAt: at, location: g.title, attempts: 0, sql: null,
    } : null;
    // A hosted gift can be recovered on another device after a save conflict.
    if (receipt) receipt.ivs = individualValues(receipt, command.recipientId);
    const next = receipt ? deposit(collection, [receipt]) : collection;
    return { ...next, giftClaims: [...claims, { id: g.id, title: g.title, at }],
      giftItems: { rare: items.rare + g.items.rare, small: items.small + g.items.small } };
  }
  if (command.type === "save-party" || command.type === "load-party" || command.type === "level-sync") {
    const { region } = command;
    if (!isBattleRegion(region)) throw new Error("Choose a region.");
    if (command.type === "level-sync") {
      if (typeof command.enabled !== "boolean") throw new Error("Choose a level sync setting.");
      return { ...collection, levelSync: { ...collection.levelSync, [region]: command.enabled } };
    }
    const ids = command.type === "save-party" ? collection.partyIds : collection.partyPresets?.[region];
    if (!ids?.length) throw new Error("Choose a party first.");
    return command.type === "save-party"
      ? { ...collection, partyPresets: { ...collection.partyPresets, [region]: [...ids] } }
      : { ...collection, partyIds: [...ids] };
  }
  if (command.type === "use-candy") {
    const { item, id } = command;
    const items = collection.giftItems;
    const target = collection.captures.find(c => c.id === id);
    if (!items || !items[item] || !target || (currentLevel(target) ?? 100) >= 100)
      throw new Error("Choose an owned Pokémon below level 100 and an available candy.");
    return { ...collection, giftItems: { ...items, [item]: items[item] - 1 },
      captures: collection.captures.map(c => c === target ? addTrainingXp(c, candies[item].xp) : c) };
  }
  if (command.type === "trainer-victory") {
    const victory = command.victory;
    if (!isTrainerVictory(victory) || victory.partyIds.some(id => !collection.captures.some(p => p.id === id))) throw new Error("The battle reward could not be verified.");
    if (collection.trainerVictories?.some(win => win.id === victory.id)) return collection;
    // A legacy Brock capture already awarded this badge's XP. Keep that owned
    // Pokémon, but do not grant the same milestone's training twice.
    const legacy = victory.stage === "brock" && collection.captures.some(p => p.id === "safari:kanto-v1:pewter");
    return { ...collection, trainerVictories: [...(collection.trainerVictories ?? []), victory],
      captures: collection.captures.map(p => victory.partyIds.includes(p.id) && !legacy ? addTrainingXp(p,trainerVictoryXp(victory.stage)) : p) };
  }
  if (command.type === "deposit") {
    if (command.receipts.some(r => r.source === "gift")) throw new Error("Use Gift Box to claim a gift.");
    return deposit(collection, command.receipts);
  }
  if (command.type === "party-add" || command.type === "party-remove" || command.type === "party-leader" || command.type === "party-reorder" || command.type === "party-place") return applyPartyCommand(collection, command);
  if (command.type === "add-box") return { ...collection, boxes: [...collection.boxes, makeBox(collection.boxes.length + 1)] };
  if (command.type === "featured") {
    if (command.ids.length > 6 || new Set(command.ids).size !== command.ids.length || command.ids.some(id => !collection.captures.some(capture => capture.id === id)))
      throw new Error("Choose up to six caught Pokémon for your profile.");
    return { ...collection, featuredIds: [...command.ids] };
  }
  if (command.type === "destination" || command.type === "rename-box" || command.type === "wallpaper") {
    if (!collection.boxes.some(box => box.id === command.boxId)) throw new Error("This box is unavailable.");
    if (command.type === "destination") return { ...collection, destinationBoxId: command.boxId };
    if (command.type === "wallpaper") {
      if (!WALLPAPERS.some(wallpaper => wallpaper.id === command.wallpaper)) throw new Error("Choose a box background.");
      return { ...collection, boxes: collection.boxes.map(box => box.id === command.boxId ? { ...box, wallpaper: command.wallpaper } : box) };
    }
    const name = command.name.trim();
    if (!name || name.length > 32) throw new Error("Box names must contain 1–32 characters.");
    return { ...collection, boxes: collection.boxes.map(box => box.id === command.boxId ? { ...box, name } : box) };
  }
  const capture = collection.captures.find(item => item.id === command.id);
  if (!capture) throw new Error("This Pokémon is not in your PC.");
  if (command.type === "battle-moves") {
    if (command.moves !== null && !legalMoves(currentPokemon(capture).id, currentLevel(capture) ?? 5, command.moves))
      throw Error("Choose up to four learned moves, including an attack when available.");
    return { ...collection, captures: collection.captures.map(c => c.id === capture.id
      ? { ...c, battleMoves: command.moves?.slice() } : c) };
  }
  if (command.type === "evolve") return { ...collection, captures: collection.captures.map(item => item.id === capture.id ? evolveCapture(item, command.at) : item) };
  if (command.type === "nickname") {
    const nickname = command.name.trim();
    if (nickname.length > 24) throw new Error("Nicknames can contain up to 24 characters.");
    return { ...collection, captures: collection.captures.map(item => item.id === capture.id ? { ...item, nickname } : item) };
  }
  if (command.type === "favorite") return { ...collection, captures: collection.captures.map(item => item.id === capture.id ? { ...item, favorite: command.favorite } : item) };
  if (!collection.boxes.some(box => box.id === command.boxId) || !Number.isInteger(command.slot) || command.slot < 0 || command.slot >= 30)
    throw new Error("Choose a slot in an available box.");
  const occupant = collection.captures.find(item => item.boxId === command.boxId && item.slot === command.slot);
  return { ...collection, captures: collection.captures.map(item => item.id === capture.id ? { ...item, boxId: command.boxId, slot: command.slot }
    : item.id === occupant?.id ? { ...item, boxId: capture.boxId, slot: capture.slot } : item) };
}
