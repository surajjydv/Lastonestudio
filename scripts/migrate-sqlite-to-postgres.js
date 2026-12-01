import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { createPostgresDatabase } from "../backend/src/postgres.js";

const TABLES = [
  "users",
  "courses",
  "internship_tracks",
  "sessions",
  "enrollments",
  "internship_applications",
  "enquiries",
  "projects",
  "tasks",
  "audit_events",
  "platform_settings",
  "email_otps",
  "google_oauth_states"
];

const GENERATED_ID_TABLES = [
  "users",
  "courses",
  "enrollments",
  "internship_tracks",
  "internship_applications",
  "enquiries",
  "projects",
  "tasks",
  "audit_events",
  "email_otps"
];

const sqlitePath = process.env.DB_PATH || path.join(process.cwd(), "data", "lastone.db");
const connectionString = process.env.SUPABASE_DB_URL;

if (!connectionString) {
  throw new Error("Set SUPABASE_DB_URL in .env before running this migration.");
}
if (sqlitePath === ":memory:" || !fs.existsSync(sqlitePath)) {
  throw new Error(`SQLite source database was not found: ${sqlitePath}`);
}

const source = new DatabaseSync(sqlitePath, { readOnly: true });
let destination;

try {
  destination = await createPostgresDatabase(connectionString);
  const sourceTables = new Set(
    source.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all().map(({ name }) => name)
  );
  const copied = {};

  await destination.transaction(async () => {
    for (const table of TABLES) {
      if (!sourceTables.has(table)) continue;
      const { count } = await destination.prepare(`SELECT COUNT(*) AS count FROM "${table}"`).get();
      if (count > 0) {
        throw new Error(`Supabase table "${table}" is not empty; migrate only into a new database.`);
      }
    }

    for (const table of TABLES) {
      if (!sourceTables.has(table)) continue;
      const rows = source.prepare(`SELECT * FROM "${table}"`).all();
      if (rows.length === 0) {
        copied[table] = 0;
        continue;
      }

      const columns = Object.keys(rows[0]);
      const columnList = columns.map((column) => `"${column}"`).join(", ");
      const placeholders = columns.map(() => "?").join(", ");
      const insert = destination.prepare(
        `INSERT INTO "${table}" (${columnList}) VALUES (${placeholders})`
      );
      for (const row of rows) {
        const values = columns.map((column) => (
          table === "users" && column === "email_verified" ? Boolean(row[column]) : row[column]
        ));
        await insert.run(...values);
      }
      copied[table] = rows.length;
    }

    for (const table of GENERATED_ID_TABLES) {
      await destination.query(
        `SELECT setval(pg_get_serial_sequence('${table}', 'id'), COALESCE(MAX(id), 1), COUNT(*) > 0) FROM ${table}`,
        []
      );
    }
  });

  console.log("SQLite data migration complete:", copied);
} finally {
  source.close();
  if (destination) await destination.close();
}
