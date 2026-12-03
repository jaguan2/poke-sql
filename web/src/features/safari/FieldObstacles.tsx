import { useRef, type CSSProperties } from "react";
import { placedObstacles, type FieldObstacleState, type PlacedObstacle } from "./obstacles";
import "./FieldObstacles.css";

function ObstacleSprite({ object, position }: { object: PlacedObstacle; position: (x: number, y: number) => CSSProperties }) {
  const initiallyRemoved = useRef(object.removed);
  return <span className="field-obstacle" aria-hidden="true" data-kind={object.kind} data-id={object.id} data-x={object.x} data-y={object.y}
    data-removed={object.removed} data-clearing={!initiallyRemoved.current && object.removed}
    style={{ ...position(object.x, object.y), zIndex: object.y + 2, backgroundImage: `url('${import.meta.env.BASE_URL}safari/obstacles/${object.kind}.png')` }} />;
}
export function FieldObstacles({ mapId, state, position }: { mapId: string; state?: FieldObstacleState; position: (x: number, y: number) => CSSProperties }) {
  return placedObstacles(mapId, state).map(object => <ObstacleSprite key={`${mapId}:${object.id}`} object={object} position={position} />);
}
