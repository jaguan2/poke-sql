import { scope } from "../../shared/storage/account";
import type { AdventureRoute } from "./adventure-route";
import { routeExits } from "./route-exits";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import type { SafariSession } from "./types";
import type { Direction, SafariZoneDefinition, ZoneId } from "./zones";
import { isBesideHoneyTree, routeCamera, rustlingPatch, tileAt, zoneById } from "./zones";
import { isRegionLocation, regionFor, regionPortals } from "./regions";
import type { WeatherId } from "./zones";
import { TrainerSprite } from "../../shared/trainer/TrainerSprite";
import type { TrainerId } from "../../shared/trainer/profile";
import { SafariRanger } from "./SafariRanger";
import { RANGER_POSITIONS, rangerSighting } from "./ranger";
import { SAFARI_STEP_MS, useSafariMovement } from "./use-safari-movement";
import { RouteTrainers } from "./RouteTrainers";
import { WorldTerrain } from "./world/WorldTerrain";
import { FieldDialogue } from "./FieldDialogue";
import { FIELD_MENUS, facingTile, fieldMessage, type FieldMessage } from "./field-interactions";
import { createPlayer, traverse } from "./world/physics";
import type { TerrainMap } from "./world/terrain";
import { FieldObstacles } from "./FieldObstacles";
import { obstacleAt, obstacleName, placedObstacles } from "./obstacles";
import type { ObstacleCommand } from "./obstacle-model";
import { fieldUnlocked } from "./adventure";

const controlsKey = scope + "pokesql:safari-controls-seen";
const terrainFor = (id: ZoneId) => `${import.meta.env.BASE_URL}safari/${regionFor(id)?.id ?? "maps"}/${id}.png`;

export function SafariMap({ zone, session, active, slideMs, rustling, weather, date, onMove, onHoneyTree, onObstacle, trainer, airborne = false, gameplay, questExit, onSurf, onSmooth, challenge }: { challenge?: import("./FieldDialogue").LocalChallenge; zone: SafariZoneDefinition; session: SafariSession; active: boolean; slideMs: number; rustling: boolean; weather: WeatherId; date: string; onMove: (direction: Direction) => void; onHoneyTree: () => void; onObstacle: (command: ObstacleCommand) => void; trainer: TrainerId; airborne?: boolean; gameplay?: ReactNode; questExit?: AdventureRoute; onSurf: () => void; onSmooth: () => void }) {
  const map = useRef<HTMLDivElement>(null);
  const [terrainData, setTerrainData] = useState<TerrainMap | null>(null);
  const [dialogue, setDialogue] = useState<(FieldMessage & { water?: boolean; smoothWater?: boolean; obstacle?: ObstacleCommand }) | null>(null);
  const [feedback, setFeedback] = useState("");
  const [showControls, setShowControls] = useState(() => {
    if (session.tutorial) return false;
    try { return sessionStorage.getItem(controlsKey) !== "yes"; } catch { return true; }
  });
  const dismissControls = useCallback(() => {
    setShowControls(false);
    try { sessionStorage.setItem(controlsKey, "yes"); } catch { /* Walking still works when storage is unavailable. */ }
  }, []);
  const move = useCallback((direction: Direction) => { if (showControls) dismissControls(); onMove(direction); }, [showControls, dismissControls, onMove]);
  const interact = useCallback(() => {
    if (!active || slideMs || document.querySelector(FIELD_MENUS)) return;
    setFeedback("");
    dismissControls();
    const tile = facingTile(session.position, session.direction);
    const obstacle = obstacleAt(zone.id, tile, session.fieldObstacles);
    if (obstacle) {
      setDialogue({ title: obstacleName[obstacle.kind], text: obstacle.kind === "cut" ? "This small tree can be cut down. Use Cut?"
        : obstacle.kind === "smash" ? "This cracked rock can be broken. Use Rock Smash?" : "Push this boulder one tile with Strength?",
        obstacle: { type: obstacle.kind === "strength" ? "push" : "clear", mapId: zone.id, id: obstacle.id, at: { x: obstacle.x, y: obstacle.y }, direction: session.direction } });
      return;
    }
    const ranger = !isRegionLocation(zone.id) && RANGER_POSITIONS[zone.id];
    if (ranger && tile.x === ranger.x && tile.y === ranger.y) {
      setDialogue({ title: "Safari Ranger", text: rangerSighting(zone, weather, session.lastCatch?.pokemon.id, date) }); return;
    }
    if (zone.honeyTree && isBesideHoneyTree(zone.honeyTree, session.position)
      && tile.x >= zone.honeyTree.x && tile.x <= zone.honeyTree.x + 1 && tile.y >= zone.honeyTree.y && tile.y <= zone.honeyTree.y + 1) { onHoneyTree(); return; }
    const terrain = terrainData?.id === zone.id ? terrainData : null;
    const message = fieldMessage(zone, session.position, session.direction, terrain?.signs ?? [], false, undefined, session);
    if (message) { setDialogue(message); return; }
    if (tile.x === zone.start.x && tile.y === zone.start.y) { setDialogue({ title: zone.name, text: zone.description }); return; }
    const shore = terrain && traverse(createPlayer(terrain, session.position, "walking", session.direction), new Map([[terrain.id, terrain]])).transition;
    if (shore || tileAt(zone, tile) === "~" || session.fieldMode === "surfing") {
      if (!fieldUnlocked(session, "surf")) { setDialogue({ title: "Surf", text: "Earn the Cascade Badge in Cerulean City to explore the water." }); return; }
      if (shore && tileAt(zone, tile) !== "~" && session.fieldMode !== "surfing") { setDialogue({ title: "Water", text: "Use Smooth movement to Surf here.", smoothWater: true }); return; }
      setDialogue({ title: "Water", text: session.fieldMode === "surfing" ? "Face dry land to come ashore." : "The water looks calm. Surf with Lapras?", water: true }); return;
    }
    setFeedback("Face a sign, trainer or water, then interact.");
  }, [active, slideMs, dismissControls, session, zone, weather, date, terrainData, onHoneyTree]);
  useEffect(() => { setDialogue(null); setFeedback(""); }, [zone.id, active]);
  useSafariMovement(map, active, move, interact, onSurf);
  const closeDialogue = () => { setDialogue(null); map.current?.focus({ preventScroll: true }); };
  useEffect(() => { if (active && !document.querySelector(FIELD_MENUS)) map.current?.focus({ preventScroll: true }); }, [active, zone.id]);
  useEffect(() => {
    for (const id of new Set(regionPortals(zone.id).map(portal => portal.to))) {
      const image = new Image(); image.src = terrainFor(id);
      void image.decode().catch(() => {}); // The visible image can retry a failed preload.
    }
  }, [zone.id]);
  const pose = session.direction === "down" ? [0, 3, 0, 4] : session.direction === "up" ? [1, 5, 1, 6] : [2, 7, 2, 8];
  const frame = pose[slideMs ? 0 : session.steps % 4];
  const patch = useMemo(() => session.bag?.repelSteps ? null : rustlingPatch(zone, session.catches, session.position), [zone, session.catches, session.position, session.bag?.repelSteps]);
  const inGrass = tileAt(zone, session.position) === "g";
  const width = zone.map[0].length, height = zone.map.length;
  const camera = routeCamera(zone, session.position);
  const ranger = isRegionLocation(zone.id) ? undefined : RANGER_POSITIONS[zone.id];
  const rangerVisible = ranger && ranger.x >= camera.x && ranger.x < camera.x + camera.width && ranger.y >= camera.y && ranger.y < camera.y + camera.height;
  const tree = zone.honeyTree;
  const canCheckTree = tree && active && slideMs === 0 && isBesideHoneyTree(tree, session.position);
  const terrain = terrainFor(zone.id);
  const exits = useMemo(() => routeExits(zone), [zone]);
  const position = (x: number, y: number): CSSProperties => ({ left: `${(x + 0.5) / width * 100}%`, top: `${(y + 0.5) / height * 100}%` });
  return <>
    <div className={`safari-map safari-terrain-${zone.encounterTerrain}${isRegionLocation(zone.id) ? " is-region" : ""}${rustling ? " is-rustling" : ""}${slideMs ? " is-sliding" : ""}`} ref={map} role="group" aria-label={`${zone.name} exploration map`} aria-describedby="safari-controls-help" tabIndex={active ? 0 : -1}
      data-camera-x={camera.x} data-camera-y={camera.y} style={{ aspectRatio: `${camera.width}/${camera.height}`, "--safari-step-duration": `${slideMs || SAFARI_STEP_MS}ms` } as CSSProperties}>
      <div className="safari-route-world" key={zone.id} style={{ width: `${width / camera.width * 100}%`, height: `${height / camera.height * 100}%`, transform: `translate(${-camera.x / width * 100}%, ${-camera.y / height * 100}%)`, "--route-columns": width, "--route-foreground-depth": height + 3 } as CSSProperties}>
        <img className="safari-terrain" src={terrain} alt="" width={width * 16} height={height * 16} draggable={false} />
        <WorldTerrain key={zone.id} zoneId={zone.id} width={width} height={height} onTerrain={setTerrainData} />
        <span className="safari-trailhead" style={position(zone.start.x, zone.start.y)} aria-hidden="true">⚑</span>
        {patch && <span className="safari-rustle" style={position(patch.x, patch.y)} data-x={patch.x} data-y={patch.y} aria-hidden="true"><span>✦</span><i className="safari-hotspot-grass" /></span>}
        {exits.map((exit, index) => <span key={`${exit.x}-${exit.y}`} className="safari-exit" style={position(exit.x, exit.y)}
          data-side={exit.side} data-quest={!!questExit && exit.portals.some(p => p.to === questExit.next && p.x === questExit.x && p.y === questExit.y)} data-near={Math.abs(exit.x - session.position.x) <= 4 && Math.abs(exit.y - session.position.y) <= 4} aria-hidden="true">{exit.symbol}<span>{index + 1}. {exit.label ? `${exit.label} · ` : ""}{zoneById(exit.to).name}</span></span>)}
        <RouteTrainers zoneId={zone.id} position={position} />
        <FieldObstacles mapId={zone.id} state={session.fieldObstacles} position={position} />
        <div className="safari-player" style={{ ...position(session.position.x, session.position.y), zIndex: session.position.y + 2, visibility: airborne ? "hidden" : undefined }} data-x={session.position.x} data-y={session.position.y} data-facing={session.direction}>
          {session.fieldMode === "surfing" && <span className="classic-surf-mount" style={{ backgroundImage: `url(${import.meta.env.BASE_URL}safari/travel/lapras.png)`, backgroundPositionY: `${["down", "up", "left", "right"].indexOf(session.direction) / 3 * 100}%` }} />}
          <TrainerSprite trainer={trainer} pose="walking" frame={frame} flipped={session.direction === "right"} className="safari-trainer" />
        </div>
        {rangerVisible && <SafariRanger style={position(ranger.x, ranger.y)} active={active} trainer={trainer}
          sighting={rangerSighting(zone, weather, session.lastCatch?.pokemon.id, date)} />}
        {tree && <button type="button" className="safari-honey-tree" style={position(tree.x + .5, tree.y + .5)}
          data-edge={tree.x === 0 ? "left" : tree.x + 2 === width ? "right" : undefined}
          aria-label="Check Honey Tree" aria-describedby="safari-honey-help"
          disabled={!canCheckTree} onClick={onHoneyTree}>
          <span aria-hidden="true">{canCheckTree ? "Check Honey Tree" : "◆"}</span>
        </button>}
        {inGrass && !slideMs && <span key={session.steps} className="safari-grass-contact" style={position(session.position.x, session.position.y)} aria-hidden="true" />}
      </div>
      <div className={`safari-weather safari-weather-${weather}`} aria-hidden="true" />
      <span className="safari-map-label" key={`label-${zone.id}`}>{zone.routeName}</span>
      <p id="safari-controls-help" hidden>Hold WASD or arrow keys to walk. Face a target and press E or Space, left-click or tap the map to interact. On a touchscreen, swipe and hold to keep walking. Open menus and typing pause walking.</p>
      {showControls && <aside className="safari-controls-popup" aria-label="Safari controls">
        <p>Use <kbd>WASD</kbd> or <kbd>arrow keys</kbd> to walk.</p>
        <p>On a touchscreen, swipe the map and hold to keep walking.</p>
        <p>Face a sign, trainer or water. Press <kbd>E</kbd> / <kbd>Space</kbd>, or click or tap the map to interact.</p>
        <button type="button" className="btn btn-primary" onClick={dismissControls}>Got it</button>
      </aside>}
      {rustling && <p className="safari-grass-alert" role="status">{session.encounter?.source === "honey-tree" ? "The Honey Tree is shaking!" : zone.encounterTerrain === "grass" ? "Something is moving in the grass!" : "Something is moving nearby!"}</p>}
      {gameplay}
    </div>
    <div className="overworld-controls"><span>E / Space · Left-click or tap map: interact with what you are facing</span>
      <button type="button" className="btn" disabled={!active || !!slideMs} onClick={interact}>Interact</button>
      {zone.map.some(row => row.includes("~")) && <button type="button" className="btn" disabled={!active || !!slideMs || !fieldUnlocked(session, "surf")} onClick={onSurf}>Surf / Land</button>}
      {placedObstacles(zone.id, session.fieldObstacles).some(o => o.kind === "strength") && <button type="button" className="btn" disabled={!active || !!slideMs || !Object.keys(session.fieldObstacles?.maps[zone.id]?.boulders ?? {}).length}
        onClick={() => setDialogue({ title: "Reset boulders", text: "Return this area's boulders to their starting places? If a boulder would cover you, you will return to the trailhead.", obstacle: { type: "reset", mapId: zone.id } })}>Reset boulders</button>}
      {feedback && <span role="status">{feedback}</span>}
    </div>
    {dialogue && <FieldDialogue challenge={challenge} message={dialogue} onClose={closeDialogue}
      confirm={dialogue.obstacle ? { label: dialogue.title, action: () => { onObstacle(dialogue.obstacle!); closeDialogue(); } }
        : dialogue.smoothWater ? { label: "Use Smooth movement", action: () => { setDialogue(null); onSmooth(); } }
        : dialogue.water ? { label: session.fieldMode === "surfing" ? "Land" : "Surf", action: () => { setDialogue(null); onSurf(); map.current?.focus({ preventScroll: true }); } } : undefined} />}
    {tree && <p id="safari-honey-help" className="safari-honey-help">Walk beside the golden tree and select Check Honey Tree to meet a wild Pokémon.</p>}
    <details className="safari-route-overview"><summary>Route map <span>{isRegionLocation(zone.id) ? "Your position and exits" : "Find the trailhead and shaking patch"}</span></summary>
      <div className="safari-route-miniature" style={{ width: Math.min(640, width * 12, 300 * width / height), aspectRatio: `${width}/${height}` }} role="img" aria-label={`${zone.routeName} overview: your position, trailhead, shaking patch, and numbered exits`}>
        <img src={terrain} alt="" width={width * 16} height={height * 16} draggable={false} />
        <span className="safari-mini-start" style={position(zone.start.x, zone.start.y)} aria-hidden="true">⚑</span>
        {ranger && <span className="safari-mini-ranger" style={position(ranger.x, ranger.y)} aria-hidden="true">!</span>}
        {tree && <span className="safari-mini-honey" style={position(tree.x + .5, tree.y + .5)} title="Honey Tree">◆</span>}
        {patch && <span className="safari-mini-patch" style={position(patch.x, patch.y)} aria-hidden="true">✦</span>}
        {exits.map((exit, index) => <span key={`${exit.x}-${exit.y}`} className="safari-mini-exit" data-side={exit.side} style={position(exit.x, exit.y)} title={zoneById(exit.to).name}>{index + 1}</span>)}
        <span className="safari-mini-player" style={position(session.position.x, session.position.y)} aria-hidden="true">●</span>
      </div><p>● You · ⚑ Start{ranger ? " · ! Ranger" : ""}{tree ? " · ◆ Honey Tree" : ""}{patch ? " · ✦ Shaking patch" : ""}{exits.length ? " · Numbers: exits" : ""}</p><p className="safari-position" role="status">Trail position {session.position.x + 1}, {session.position.y + 1} · {session.steps} steps</p>
      {exits.length > 0 && <ol className="safari-exit-directory" aria-label="Route exits">{exits.map(exit => <li key={`${exit.x}-${exit.y}`}>
        <span aria-hidden="true">{exit.symbol}</span> {zoneById(exit.to).name} <small>{exit.side === "entrance" ? "Entrance / stairs" : `${exit.side[0].toUpperCase()}${exit.side.slice(1)} edge`}</small>
      </li>)}</ol>}
    </details>
  </>;
}
