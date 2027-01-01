import shinyIds from "./shiny-sprites.json" with { type: "json" };

const shinySpecies = new Set<number>(shinyIds);

export const hasShinySprite = (id: number) => shinySpecies.has(id);

export function pokemonSprite(id: number, shiny?: boolean): string {
  // Lake of Rage is always shiny, even in installations without a second sprite.
  // A fragment lets the renderer recolor the same offline asset.
  if (id === 130 && shiny && !hasShinySprite(id)) return `${import.meta.env.BASE_URL}sprites/130.png#shiny`;
  const folder = shiny && hasShinySprite(id) ? "sprites/shiny/" : "sprites/";
  return `${import.meta.env.BASE_URL}${folder}${id}.png`;
}
