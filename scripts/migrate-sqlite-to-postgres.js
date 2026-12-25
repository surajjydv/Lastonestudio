import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { createPostgresDatabase } from "../backend/src/config/postgres.js";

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
  "google_oauth_states",
  "quiz_attempts",
  "curriculum_content"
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
  "email_otps",
  "quiz_attempts"
];

const PRIMARY_KEYS = {
  users: "id",
  courses: "id",
  internship_tracks: "id",
  sessions: "token",
  enrollments: "id",
  internship_applications: "id",
  enquiries: "id",
  projects: "id",
  tasks: "id",
  audit_events: "id",
  platform_settings: "key",
  email_otps: "id",
  google_oauth_states: "state_hash",
  quiz_attempts: "id",
  curriculum_content: ["target_type", "target_id"]
};

function getSourceKey(table, row) {
  const columns = Array.isArray(PRIMARY_KEYS[table]) ? PRIMARY_KEYS[table] : [PRIMARY_KEYS[table]];
  return JSON.stringify(columns.map((column) => String(row[column] ?? "")));
}

function valuesMatch(table, sourceRow, destinationRow) {
  return Object.entries(sourceRow).every(([column, sourceValue]) => {
    if (!(column in destinationRow)) return false;
    const destinationValue = destinationRow[column];
    if (table === "users" && column === "email_verified") {
      return Boolean(sourceValue) === Boolean(destinationValue);
    }
    return String(sourceValue ?? "") === String(destinationValue ?? "");
  });
}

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
  const sourceRowsByTable = new Map();

  await destination.transaction(async () => {
    for (const table of TABLES) {
      if (!sourceTables.has(table)) continue;
      const sourceRows = source.prepare(`SELECT * FROM "${table}"`).all();
      const sourceByKey = new Map(sourceRows.map((row) => [getSourceKey(table, row), row]));
      sourceRowsByTable.set(table, sourceByKey);

      const destinationRows = await destination.prepare(`SELECT * FROM "${table}"`).all();
      for (const destinationRow of destinationRows) {
        const key = getSourceKey(table, destinationRow);
        const sourceRow = sourceByKey.get(key);
        if (!sourceRow || !valuesMatch(table, sourceRow, destinationRow)) {
          throw new Error(
            `Supabase table "${table}" contains data that differs from the SQLite source; migration stopped without overwriting it.`
          );
        }
      }
    }

    for (const table of TABLES) {
      if (!sourceTables.has(table)) continue;
      const rows = [...sourceRowsByTable.get(table).values()];
      if (rows.length === 0) {
        copied[table] = { inserted: 0, alreadyPresent: 0 };
        continue;
      }

      const columns = Object.keys(rows[0]);
      const columnList = columns.map((column) => `"${column}"`).join(", ");
      const placeholders = columns.map(() => "?").join(", ");
      const insert = destination.prepare(
        `INSERT INTO "${table}" (${columnList}) VALUES (${placeholders}) ON CONFLICT DO NOTHING`
      );
      let inserted = 0;
      for (const row of rows) {
        const values = columns.map((column) => (
          table === "users" && column === "email_verified" ? Boolean(row[column]) : row[column]
        ));
        const result = await insert.run(...values);
        inserted += result.changes;
      }
      copied[table] = { inserted, alreadyPresent: rows.length - inserted };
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
