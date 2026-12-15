/** Apply scripts/schema.sql to the configured PostgreSQL database. */
import "dotenv/config";
import fs from "fs";
import path from "path";
import { getPool } from "../lib/db";

async function main() {
  const sql = fs.readFileSync(path.join(__dirname, "schema.sql"), "utf8");
  await getPool().query(sql);
  console.log("Schema applied successfully.");
  await getPool().end();
}

main().catch((error) => {
  console.error("Could not apply schema:", error);
  process.exit(1);
});
