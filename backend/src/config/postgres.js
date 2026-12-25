import fs from "node:fs";
import { AsyncLocalStorage } from "node:async_hooks";
import pg from "pg";

const { Pool } = pg;
const GENERATED_ID_TABLES = new Set([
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
]);

function toPostgresPlaceholders(sql) {
  let index = 0;
  let quote = "";
  let result = "";
  for (let i = 0; i < sql.length; i += 1) {
    const char = sql[i];
    if (quote) {
      result += char;
      if (char === quote && sql[i + 1] === quote) {
        result += sql[i + 1];
        i += 1;
      } else if (char === quote) {
        quote = "";
      }
      continue;
    }
    if (char === "'" || char === '"') {
      quote = char;
      result += char;
    } else if (char === "?") {
      index += 1;
      result += `$${index}`;
    } else {
      result += char;
    }
  }
  return result;
}

function normalizeRow(row) {
  if (!row) return row;
  for (const key of ["count", "cnt", "max_course_score", "max_screen_score"]) {
    if (typeof row[key] === "string" && /^\d+$/.test(row[key])) {
      row[key] = Number(row[key]);
    }
  }
  return row;
}

export function getSupabaseSslConfig(env = process.env) {
  const mode = env.SUPABASE_SSL_MODE || "verify-full";
  if (mode !== "require" && mode !== "verify-full") {
    throw new Error("SUPABASE_SSL_MODE must be either 'require' or 'verify-full'.");
  }

  const ca = env.SUPABASE_CA_CERT || (
    env.SUPABASE_CA_CERT_PATH
      ? fs.readFileSync(env.SUPABASE_CA_CERT_PATH, "utf8")
      : undefined
  );
  if (mode === "verify-full" && !ca) {
    throw new Error("SUPABASE_CA_CERT or SUPABASE_CA_CERT_PATH is required for verify-full TLS.");
  }

  return {
    rejectUnauthorized: mode === "verify-full",
    ...(ca ? { ca } : {})
  };
}

export async function createPostgresDatabase(connectionString) {
  if (!/^postgres(ql)?:\/\//i.test(connectionString)) {
    throw new Error("SUPABASE_DB_URL must be a PostgreSQL connection string.");
  }

  const parsedConnectionString = new URL(connectionString);
  for (const key of [...parsedConnectionString.searchParams.keys()]) {
    if (key.startsWith("ssl") || key === "uselibpqcompat") parsedConnectionString.searchParams.delete(key);
  }
  const pool = new Pool({
    connectionString: parsedConnectionString.toString(),
    ssl: getSupabaseSslConfig(),
    max: Number(process.env.PG_POOL_MAX || (process.env.VERCEL ? 1 : 5)),
    connectionTimeoutMillis: 10_000
  });
  const database = new PostgresDatabase(pool);
  try {
    await database.exec(fs.readFileSync(new URL("../../../supabase/schema.sql", import.meta.url), "utf8"));
  } catch (error) {
    await database.close();
    throw error;
  }
  return database;
}

class PostgresDatabase {
  isPostgres = true;
  transactionContext = new AsyncLocalStorage();

  constructor(pool) {
    this.pool = pool;
  }

  prepare(sql) {
    return {
      get: async (...params) => {
        const result = await this.query(sql, params);
        return normalizeRow(result.rows[0]);
      },
      all: async (...params) => {
        const result = await this.query(sql, params);
        return result.rows.map(normalizeRow);
      },
      run: async (...params) => {
        let statement = sql.trim().replace(/;$/, "");
        const insert = statement.match(/^INSERT\s+INTO\s+([a-z_][a-z0-9_]*)/i);
        if (insert && GENERATED_ID_TABLES.has(insert[1].toLowerCase()) && !/\bRETURNING\b/i.test(statement)) {
          statement += " RETURNING id";
        }
        const result = await this.query(statement, params);
        return {
          lastInsertRowid: result.rows[0]?.id ?? null,
          changes: result.rowCount ?? 0
        };
      }
    };
  }

  async exec(sql) {
    return this.query(sql, []);
  }

  async query(sql, params) {
    const client = this.transactionContext.getStore() || this.pool;
    return client.query(toPostgresPlaceholders(sql), params);
  }

  async transaction(callback) {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const result = await this.transactionContext.run(client, callback);
      await client.query("COMMIT");
      return result;
    } catch (error) {
      try {
        await client.query("ROLLBACK");
      } catch {
        // Keep the original transaction error.
      }
      throw error;
    } finally {
      client.release();
    }
  }

  close() {
    return this.pool.end();
  }
}
