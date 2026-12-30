# Publishing Mystery Gifts

## Hosted servers

Sign in as an administrator and open **Account → Mystery Gifts**. Pick **Gift Box** for direct delivery or **Redemption code** for a code you distribute yourself. Choose up to 100 usernames or everyone (including accounts created while the event is active). Include a Pokémon at level 5–100, candy, or both. A star marks species with a shiny sprite.

For a Pokémon, **Individual values** defaults to an automatic roll per recipient. Choose **Perfect** for six 31s or **Custom** for six fixed values in HP, Attack, Defense, Special Attack, Special Defense and Speed order. Explicit values override encounter guarantees. Standalone signed gifts without IVs still work.

Times use your browser’s local zone. Leave the start blank for immediate availability and expiration blank for no deadline. The server checks times when listing and claiming gifts. Expiration is exclusive. Every trainer can claim once. A code can also have a total redemption limit across trainers. Copy the generated code before leaving the page. Only a hash is stored. If lost, retire the event and create a replacement. A replacement is a separate gift, so prior recipients could claim again.

For one trainer, open **Trainers → select a username → Gifts**. The history includes server claims, targeted offers and server-wide Gift Box events. Public codes appear after redemption. **Send gift** opens a direct Gift Box delivery for that username, even before the trainer has synced a save. Leave the start blank to deliver immediately. Use **Mystery Gifts** for shared codes, multiple recipients or changes to scheduled gifts.

In **Delivery history**, expand **Claim history** to see trainer usernames and server claim times in your local time zone, newest first, 25 per page. Use **Refresh** for recent claims. This history only covers gifts issued by this server.

Choose **Edit scheduled gift** to change the title, message, rewards, recipients, start time, expiration or redemption limit. The delivery method and existing code stay fixed. The new start must still be in the future. If another admin saves first or the gift goes live, the server rejects the edit. Cancel the edit and refresh to see the latest version.

While a signed-in player has the app visible, it checks for new Gift Box deliveries about every 15 seconds and on return to the tab or network. A 12-second alert offers **Open Gift Box** or dismissal without claiming the reward. The badge stays updated. The first successful check establishes the starting inbox silently. An open Gift Box updates in place. This applies to server deliveries, including scheduled gifts. Codes and the signed public catalog do not trigger alerts.

Players open **Gift Box** to check for gifts or enter a code. **Retire** stops future claims. It preserves receipts, so players can use **Finish delivery** after an interrupted save. Counts measure server claims, including pending PC deliveries. As with other synced game progress, inventory is client-managed. This is not an anti-cheat system.

## Signed public gifts (standalone and hosted)

The [public catalog](https://raw.githubusercontent.com/jaguan2/poke-sql/gifts/catalog.json) is the only file on the [gifts branch](https://github.com/jaguan2/poke-sql/tree/gifts). A player needs a build containing the Gift Box reader and matching public key once. Future events use that catalog. The app checks when Gift Box opens or the player chooses **Check for gifts**. GitHub may cache changes for several minutes.

## Send an event

Use Node 22.12+ (tested on 24), Git with push access to jaguan2/poke-sql, and the signing workstation. Open a terminal in `web`.

1. Run `npm run gifts`. Open the temporary localhost link it prints. Keep the link private.
2. Choose a permanent lowercase ID, title and message. Leave dates blank for immediate or indefinite availability. Start is inclusive and end is exclusive at 00:00 UTC. For all of July 2027 use 2027-07-01 through 2027-08-01.
3. Select one Pokémon by name and a level from 5 to 100. Only species marked ★ have a bundled shiny sprite. Alternatively select **Items only**. Each delivery can include up to 99 of each candy. Rare Candy adds 100 XP and Exp. Candy S adds 800 XP. One level costs 100 XP, capped at level 100.
4. Choose **Add and sign locally**. Review all listed events. **Retire locally** removes an event from the next catalog. Stop the generator with Ctrl+C. The catalog allows 100 entries and 64 KiB total. Retire old events to make room.
5. Run `npm run gifts -- verify` to check the local signature, revision and IDs. Run `npm run gifts:publish` to publish the entire signed catalog. This creates a single-file commit on the gifts branch without changing your working branch or staging area. Never merge that branch into main.
6. Check the public catalog revision, then open Gift Box and refresh. Scheduled gifts appear on their start day. The entire feed, including future events, is public.

Never recycle IDs, even after retirement. A claimed ID cannot be claimed again by changing its contents. For a correction, retire the old entry and decide whether a new ID should reward previous recipients again. Removal cannot recall claimed rewards. Offline copies may remain available until refreshed or expired, so set an end date for limited events.

## Signing and recovery

The generator listens on loopback only. Its Node process signs using Ed25519. The private key is in `~/.pokesql/gifts.pem` and the working copy is in `~/.pokesql/catalog.json`. Back up the private key securely outside Git and restrict access to the signing account. Losing or compromising the key requires shipping an updated public key to players. Never publish the key or paste it into a web form. The app contains only [the verification key](../web/src/shared/gift-key.json).

Use one publishing workstation. On a replacement machine restore the original key first. When the working copy is absent, the generator fetches and verifies the current public feed. If your local revision is stale, preserve your draft separately, restore the latest signed feed and reapply unpublished changes. Publishing rejects equal or older revisions and uses a normal push. Never force-push.

## Local saves and verification

The web app fetches anonymously from GitHub. Electron exposes one fixed GET route at `/gift-feed` with no general network bridge. Both verify the signature and schema before caching and reverify cached data. No player queries or save contents are sent to GitHub. Offline claims use the device clock. Deduplication is per local save, with no account-wide enforcement. Resetting practice SQL leaves gifts intact. Clearing app data removes standalone claims and ownership. Hosted accounts sync their claim history through the [account save](HOSTING.md).

PC placement, candy counts and claim receipts share one IndexedDB transaction. Gift Pokémon can join the party without marking SQL discoveries. Bag use spends one candy and saves XP together. Additional item types require an app update to implement their effects.

Run `npm run test:gifts` from web for the disposable generator and local Git publication test. After `npm run build`, run `npx playwright test tests/browser/gifts.spec.ts tests/engine/gifts.spec.ts` and `npm run test:desktop -- gifts.spec.ts`. Set `POKESQL_LIVE_GIFTS=1` to check the actual desktop endpoint instead of the signed empty fixture.
