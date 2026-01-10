import mongoose from "mongoose";
import { serverEnv } from "../env";
import { serverLogger } from "../logger";

const log = serverLogger.child({ module: "mongodb" });

declare global {
  // eslint-disable-next-line no-var
  var mongooseConnection: mongoose.Connection | undefined;
}

let connection: mongoose.Connection | null = null;

export async function getMongoConnection(): Promise<mongoose.Connection> {
  // In development, reuse connection across HMR
  if (serverEnv.NODE_ENV === "development" && globalThis.mongooseConnection) {
    return globalThis.mongooseConnection;
  }

  if (connection) {
    return connection;
  }

  const uri = serverEnv.MONGODB_URI;
  log.info("Connecting to MongoDB", { dbName: "mochi" });

  try {
    await mongoose.connect(uri, {
      dbName: "mochi",
    });

    connection = mongoose.connection;

    if (serverEnv.NODE_ENV === "development") {
      globalThis.mongooseConnection = connection;
    }

    // Set up connection event handlers
    connection.on("error", (err) => {
      log.error("MongoDB connection error", { error: err.message });
      console.error("[MongoDB] Connection error:", err);
    });

    connection.on("disconnected", () => {
      log.warn("MongoDB disconnected");
      console.warn("[MongoDB] Disconnected");
    });

    connection.on("reconnected", () => {
      log.info("MongoDB reconnected");
      console.log("[MongoDB] Reconnected");
    });

    log.info("MongoDB connected successfully", { readyState: connection.readyState });
    console.log("[MongoDB] Connected successfully");
    return connection;
  } catch (error) {
    log.error("MongoDB connection failed", { error: error instanceof Error ? error.message : error });
    console.error("[MongoDB] Connection failed:", error);
    throw error;
  }
}

export async function ensureConnected(): Promise<void> {
  await getMongoConnection();
}
