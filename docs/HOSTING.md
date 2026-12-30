# Local hosted mode

Start Docker Desktop with Linux containers. From the repository root with Node 22.12+ run

```sh
node scripts/setup-host.mjs
docker compose up -d --build
docker compose ps
```

Open [http://localhost:8080](http://localhost:8080). Use that exact address for sign-in. The app checks the request origin. If port 8080 is busy, set both `PORT=8081` and `ORIGIN=http://localhost:8081` in the root `.env` and rerun Compose.

The setup script creates two random PostgreSQL passwords in a local ignored `.env`. It preserves existing files. Back up that file privately alongside the database volume. Do not change database credentials on an existing volume without coordinating password rotation. The database stays on the Compose network, with no published PostgreSQL port. The web port binds to loopback only.

## Accounts

On the sign-in page, choose **Create account** and then **Register**. The town arrows preview different regions without changing your starting location. Usernames are case insensitive and support 3–24 ASCII letters, digits or underscores. Passwords are 12–128 characters. Every signup creates a regular trainer. After registering your own username, grant it administrator access from the host. Replace `your_username` below.

```sh
docker compose run --rm migrate node role.mjs your_username admin
```

Open **Account** in the app header to see the admin dashboard. The same command with `user` removes admin access. Role changes apply on the next server request. The application database role cannot edit account roles. Set `REGISTRATION=closed` in `.env` and run `docker compose up -d` to stop new registrations.

Passwords use salted scrypt. The server stores session token hashes. HttpOnly cookies expire after 12 hours and sign-out revokes the session. This configuration is for local development. Review HTTPS, proxy configuration, access controls, backups and registration policy before exposing it beyond localhost.

## Admin dashboard

Open **Account** as an administrator to search trainers by username, trainer name or
location. Sort by last save, username, Pokémon owned, Gym badges or completed SQL
challenges. Select a trainer, then choose a report. **Refresh** reads current saves.

- **Map** marks the trainer’s last saved tile. Adventure and Safari Zone have
  separate positions. Older saves fall back to the resume view or Adventure
  until the player visits a map again. The save time covers all activity.
  These are game coordinates, not live presence or physical locations.
- **Pokémon** shows each owned instance, active party order, current species
  and level, shiny status and box slot. Search by species or nickname.
- **Badges** shows earned Kanto, Johto and Hoenn Gym badges separately from
  Trainer ID challenge badges. Sinnoh currently has no authored Gym chapter.
- **SQL** shows the completion status and topic of each current SQL challenge.
  The report omits drafts, solutions submitted by players and query history.

The read-only reports use player-synced progress. They are not independently
verified grades. **Account dates** shows join and last login times. A trainer
who has never synced appears in the directory without a map or progress report.

## Continue on another device

Use the same account on the same server. Wait for **Saved to server** in the
workspace footer before switching. Opening **Account** also flushes pending
saves. One hosted tab can play per account in a given browser profile. If the
other device was already open, reload it to pick up newer progress.

The default Docker port is local to the host. For a second physical device,
put an HTTPS reverse proxy in front of the loopback app and set `ORIGIN` to
its exact public origin, for example `https://pokesql.example.org`. Recreate
the app with Compose. Use that same HTTPS address on both devices. Allow up to
40 MiB for request bodies and preserve the Origin header. Consult the security
considerations above before exposing a server. Secure browser APIs require
HTTPS or localhost.

On the first visit after upgrading, open the original hosted browser profile
first and select **Sync this save** to import its local progress. Existing
standalone saves and the desktop app stay independent.

## What is stored

PostgreSQL 16 stores accounts, sessions and one current save per account.
A one-shot migration container applies ordered SQL files with a transaction
and migration lock. The app starts after successful migration. Player SQL
executes only in the SQLite worker. Hosted saves include SQL history, saved
queries, drafts and the last completed SQLite checkpoint, including data you
enter. Only use a trusted host. Database operators can read these records.
Unsaved transactions, open dialogs and query results do not transfer.

Game progress includes Trainer ID, PC Boxes, party, gift receipts, Adventure,
Safari Zone, battles, challenges and preferences. The app resumes the last
primary view (free practice, Explore, Safari Zone or PC). A fresh sign-in
requires connectivity. The account-scoped local copy remains in the browser
after sign-out. Use separate browser profiles on shared machines.

**If sync fails**, keep the original browser data. Reconnect or use the retry
control in the footer. A browser that closed before upload checks for pending
changes on its next launch. The current limits are 10 MiB of serialized progress,
8 MiB of PC data and 16 MiB of SQLite data. Larger saves remain local until
they fit. Avoid clearing browser storage while changes are pending.

**If two devices make changes**, the first accepted revision wins. Choose
**Save conflict · Review** on the other device to compare. Download a JSON
copy before selecting one complete save to keep. Choosing a save replaces the
other after confirmation. Backups are for manual recovery. There is no merge,
in-app backup import or server version history. Keep PostgreSQL backups.

## Operation and checks

- Stop with `docker compose down`. Keep the named volume. Removing volumes erases the hosted database.
- After pulling changes run `docker compose up -d --build`.
- Inspect startup using `docker compose logs migrate app`. [Health](http://localhost:8080/health) checks database access.
- For standalone use the existing web dev server or desktop app. No account configuration is needed.
- For isolated integration tests install dependencies with `npm ci` in both server and web, then run `npm run build` and `node scripts/test-hosted.mjs` from web. Requires Chrome and PostgreSQL 16 command-line tools on PATH. Uses loopback ports 55482 and 4188 and a fresh cluster under web/test-results. Run as an unprivileged user.

Admin accounts can schedule [Mystery Gifts](MYSTERY_GIFTS.md#hosted-servers) at /account. Migration 004 adds gift, recipient and claim tables. Include them in PostgreSQL backups.
