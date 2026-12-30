import pg from "pg";
const [, , name, role] = process.argv;
if (!name || !["admin", "user"].includes(role)) throw Error("Usage: node role.mjs USERNAME admin|user");
const client = new pg.Client();
await client.connect();
try {
  const result = await client.query("UPDATE accounts SET role=$2 WHERE username=$1 RETURNING username,role", [name.toLowerCase(), role]);
  if (!result.rowCount) throw Error("Register this username first.");
  console.log(result.rows[0]);
} finally { await client.end(); }
