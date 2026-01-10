import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { Logger } from "drizzle-orm";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { serverEnv } from "../env";
import { serverLogger } from "../logger";
import * as schema from "./schema";

const postgresUrl = serverEnv.POSTGRES_URL;

serverLogger.info("database URL", { postgresUrl });

class DebugLogger implements Logger {
  logQuery(query: string, params: unknown[]): void {
    if (serverEnv.NODE_ENV === "development") {
      return;
    }
    const builtQuery = combineParameters(query, params);

    console.log("db query", query, params);

    if (!serverEnv.DB_LOGGING_TO_DISK) {
      return;
    }

    const queryCacheDir = path.join(process.cwd(), ".debugQueryCache");
    if (!fs.existsSync(queryCacheDir)) {
      fs.mkdirSync(queryCacheDir);
    }

    // Generate UUID for the query
    const queryId = crypto.randomUUID();

    // Get first 30 chars of query for filename (sanitized)
    const truncatedQuery = builtQuery
      .slice(0, 30)
      .replace(/[^a-zA-Z0-9]/g, "_")
      .replace(/_+/g, "_")
      .replace(/^_|_$/g, "");

    // Write query to file
    const filename = `${truncatedQuery}_${queryId}.sql`;
    fs.writeFileSync(path.join(queryCacheDir, filename), builtQuery);
  }
}

declare global {
  var db: NodePgDatabase<typeof schema> | undefined;
}

export let pool: Pool;

if (serverEnv.NODE_ENV === "production") {
  pool = new Pool({
    connectionString: postgresUrl,
    max: 20,
    min: 0,
  });
  pool.on("error", (err, _client) => {
    serverLogger.error("unexpected error on idle client", { err });
  });
  global.db = drizzle(pool, { schema, logger: new DebugLogger() });
} else {
  pool = new Pool({
    connectionString: postgresUrl,
  });
  pool.on("error", (err, _client) => {
    serverLogger.error("unexpected error on idle client", { err });
  });
  if (!global.db) {
    global.db = drizzle(pool, { schema, logger: new DebugLogger() });
  }
}

const database = global.db;

function formatValue(value: unknown): string {
  if (value === null) {
    return "NULL";
  }
  if (typeof value === "string") {
    return `'${value.replace(/'/g, "''")}'`;
  }
  if (typeof value === "boolean") {
    return value ? "true" : "false";
  }
  return JSON.stringify(value);
}

function combineParameters(sqlTemplate: string, params: string | unknown[]): string {
  const args = Array.isArray(params) ? params : [params];

  return sqlTemplate.replace(/\$(\d+)/g, (_match, index: string) => {
    const position = parseInt(index, 10);
    return formatValue(args[position - 1]);
  });
}

export default database;
export type DB = typeof database;
