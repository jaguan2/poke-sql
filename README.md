# PokéSQL

Explore the Pokémon world and catch Pokémon by writing SQL. Practice with daily
mysteries, Adventure quests and a rotating Safari Zone, using a Pokédex of
1,025 Pokémon from Generations I–IX.

Standalone mode runs locally in your browser or the Windows app. No account, backend
or cloud database is required. Progress saves on your device, and the app works
offline after its assets are cached.

![Adventure gameplay with a SQL battle action](docs/screenshots/adventure-battle.png)

## Tech stack

- **UI:** React, TypeScript, Vite, plain CSS and CodeMirror 6.
- **SQL:** SQLite via sql.js (WebAssembly), running in a Web Worker.
- **Storage:** IndexedDB and localStorage.
- **Desktop:** Electron for Windows.
- **Data tooling:** Python ETL with PokéAPI data and bundled sprites.

## Getting started

Install **Node.js 22.12 or newer**, then run:

```sh
git clone https://github.com/jaguan2/poke-sql.git
cd poke-sql/web
npm install
npm run dev
```

Open [localhost:5173](http://localhost:5173). The database and sprites are included;
Python is only needed to rebuild data. On Windows, use `npm.cmd` if PowerShell
blocks `npm`.

```sh
npm run build     # production build
npm run desktop   # build and launch the Windows app
```

## Optional self-hosting

For local trainer accounts and an admin roster, start Docker Desktop and run
these commands from the repository root with Node 22.12+.

```sh
node scripts/setup-host.mjs
docker compose up -d --build
```

Open [localhost:8080](http://localhost:8080) and register. See the
[hosting guide](docs/HOSTING.md) to grant admin access. PostgreSQL stores
accounts, sessions, game progress and SQL workspaces. SQL runs in the browser.

For the prebuilt Windows app, see [GitHub Releases](https://github.com/jaguan2/poke-sql/releases).

More: [Screenshots](docs/screenshots/README.md) · [Architecture](docs/ARCHITECTURE.md) ·
[Testing](web/tests/README.md) · [Asset credits](docs/NATIVE_ASSETS.md)

Pokémon belongs to Nintendo, Game Freak and Creatures. This is an unofficial
educational fan project. Pokémon data and sprites are from [PokéAPI](https://pokeapi.co/).
