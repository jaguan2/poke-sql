import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
const password = () => randomBytes(32).toString("hex");
try {
  writeFileSync(new URL("../.env", import.meta.url),
    `POSTGRES_PASSWORD=${password()}\nAPP_PASSWORD=${password()}\n`, { flag: "wx", mode: 0o600 });
  console.log("Created .env for PostgreSQL. Keep this file private.");
} catch (error) {
  if (error.code !== "EEXIST") throw error;
  console.log("Existing .env preserved. Check POSTGRES_PASSWORD and APP_PASSWORD.");
}
