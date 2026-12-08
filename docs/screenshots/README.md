# PokéSQL screenshot gallery

18 views of the current production build, captured December 6, 2026 in isolated
Chrome profiles. The set mixes all eight application themes with different
features; it is not a separate photo for every theme or region. Tablet views use
touch emulation, not physical iPad hardware. Game sprites and map artwork are
application assets and are separate from this gallery.

The collection, party and profile use demonstration saves. Battle and catch
screens run the real application commands and SQL. The daily puzzle is fixed to
January 1, 2026 so this gallery does not reveal today's answer.

| View | Theme | Viewport |
| --- | --- | --- |
| [SQL workspace and sprite results](sql-workspace.png) | Master Ball | 1600 × 1200 |
| [Daily mystery and SQL clues](daily-mystery.png) | Dive Ball | 1600 × 1800 |
| [Schema and SQL guide](schema-guide.png) | Great Ball | 1600 × 1100 |
| [Adventure: choose a partner with Oak](adventure-starters.png) | Poké Ball | 1600 × 1100 |
| [Adventure: turn-based SQL battle](adventure-battle.png) | Great Ball | 1600 × 1200 |
| [Kanto map and local encounters](kanto-region-map.png) | Dusk Ball | 1600 × 1100 |
| [Hoenn: Sootopolis City](hoenn-exploration.png) | Dive Ball | 1600 × 1100 |
| [Johto: Ecruteak City](johto-exploration.png) | Luxury Ball | 1600 × 1100 |
| [Safari Zone: habitats and daily sightings](safari-zone.png) | Dusk Ball | 1600 × 1200 |
| [Safari encounter and SQL catch task](safari-encounter.png) | Ultra Ball | 1600 × 1200 |
| [Successful catch and Pokédex entry](safari-catch.png) | Heal Ball | 1600 × 1500 |
| [Find Pokémon locations with SQL](encounter-research.png) | Ultra Ball | 1600 × 1200 |
| [PC Boxes, party and individual details](pc-boxes.png) | Heal Ball | 1600 × 1400 |
| [Trainer ID and featured Pokémon](trainer-id.png) | Great Ball | 1600 × 1200 |
| [National Pokédex: seen and owned](pokedex.png) | Luxury Ball | 1600 × 1100 |
| [Settings, animations, music and colors](settings.png) | Master Ball | 1600 × 1100 |
| [Portrait tablet: SQL workspace](tablet-workspace.png) | Poké Ball | 820 × 1180, touch |
| [Landscape tablet: Adventure](tablet-adventure.png) | Dive Ball | 1180 × 820, touch |

## Adventure

![Choose Bulbasaur, Charmander or Squirtle inside the game window](adventure-starters.png)

![Fight the rival with your owned partner and a SQL action](adventure-battle.png)

## Safari Zone

![Six rotating habitats and today's Pokémon silhouettes](safari-zone.png)

![A successful SQL catch with the new Pokédex entry](safari-catch.png)

## SQL and collection

![Query the Pokédex and inspect sprite and type results](sql-workspace.png)

![Trainer ID with a demonstration party and featured Pokémon](trainer-id.png)

## Refresh the gallery

From `web/`, run `npm.cmd run screenshots`. The command builds production assets
and runs the dedicated screenshot project on its own strict port, 4176. Captures
use disposable browser contexts, bundled assets, fixed demonstration saves and
reduced motion. The normal test suite excludes this project and keeps its own
evidence under `web/test-results/`; it does not add public gallery images.

Keep **20 images or fewer**. Replace a redundant view when adding a new one.
The capture file lists the 18 supported filenames and checks the limit.

To review a refresh before replacing the gallery:

```powershell
$env:POKESQL_SCREENSHOT_DIR = 'test-results/gallery-refresh/images'
npm.cmd run screenshots
```

Inspect the images, copy the approved set into `docs/screenshots/`, remove retired
PNGs there, and update this index. Remove the environment variable afterward to
restore the default output. Keep diagnostic screenshots and traces in test results.
