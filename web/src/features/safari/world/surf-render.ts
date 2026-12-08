import type { Player } from "./physics";
import type { Position } from "../zones";

/** Visual-only mount poses never change collision, distance or saved positions. */
export function drawSurfMount(ctx: CanvasRenderingContext2D, player: Player, clock: number,
  screen: (position: Position) => Position, image: HTMLImageElement, reduced: boolean) {
  if (!image.complete || !image.naturalWidth) return;
  const frame = reduced ? 0 : Math.floor(clock * 3) % 2;
  const draw = (point: Position, alpha: number, direction = player.direction) => {
    const at = screen(point), row = ["down", "up", "left", "right"].indexOf(direction);
    ctx.save(); ctx.globalAlpha = alpha;
    ctx.drawImage(image, frame * 32, row * 32, 32, 32, at.x - 16, at.y - 9 + (reduced ? 0 : Math.sin(clock * 4)), 32, 32);
    ctx.strokeStyle = "#bdeeff"; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.ellipse(at.x, at.y + 12, reduced ? 11 : 11 + Math.sin(clock * 5), 3, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  };
  const transition = player.transition;
  if (transition && !transition.jump && transition.mode !== player.mode) {
    const progress = transition.elapsed / transition.duration, mounting = transition.mode === "surfing";
    draw(mounting ? transition.to : transition.from, reduced ? 1 : mounting ? Math.min(1, progress * 4) : Math.min(1, (1 - progress) * 4));
  } else if (player.mode === "surfing") draw(player.position, 1);
  const leaving = player.departingMount;
  if (leaving && !reduced) {
    const progress = leaving.elapsed / .4;
    const delta = { up: [0, 1], down: [0, -1], left: [1, 0], right: [-1, 0] }[leaving.direction];
    const opposite = { up: "down", down: "up", left: "right", right: "left" } as const;
    draw({ x: leaving.position.x + delta[0] * progress * .7, y: leaving.position.y + delta[1] * progress * .7 }, 1 - progress, opposite[leaving.direction]);
  }
}
