import winston, { createLogger, format } from "winston";
import { serverEnv } from "./env";

const winstonFormat =
  serverEnv.NODE_ENV === "development"
    ? winston.format.combine(
        format.errors({ stack: true }),
        format.timestamp(),
        winston.format.json(),
      )
    : winston.format.combine(
        format.errors({ stack: true }),
        format.timestamp(),
        format.json(),
        format.prettyPrint(),
        format.colorize(),
      );

const loggingTransports: winston.transport[] = [new winston.transports.Console()];

if (serverEnv.DD_LOGS_INJECTION) {
  loggingTransports.push(
    new winston.transports.File({
      filename: `/shared-volume/logs/spellbound-web-backend.log`,
      maxsize: 1_000_000,
      maxFiles: 4,
    }),
  );
}

export const serverLogger = createLogger({
  format: winstonFormat,
  transports: loggingTransports,
  level: serverEnv.NODE_ENV === "development" ? "debug" : "info",
  exitOnError: true,
});

process.on("uncaughtException", (err) => {
  serverLogger.error("Uncaught Exception", { err });
});
process.on("warning", (err) => {
  serverLogger.error("Process Warning", { err: err.stack });
});
process.on("unhandledRejection", (reason, _promise) => {
  serverLogger.error("Uncaught Rejection", { reason });
});
process.on("uncaughtException", (error) => {
  console.error("Uncaught Exception:", error);
  serverLogger.error("Uncaught Exception", { error });
});

process.on("SIGTERM", () => {
  serverLogger.error("SIGTERM received - graceful shutdown initiated");

  serverLogger.close();
  setTimeout(() => {
    process.exit(0);
  }, 10);
});

process.on("SIGINT", () => {
  serverLogger.error("SIGINT received (Ctrl+C) - graceful shutdown initiated");
  serverLogger.close();
  setTimeout(() => {
    process.exit(0);
  }, 10);
});

process.on("SIGHUP", () => {
  serverLogger.error("SIGHUP received - terminal closed or session ended");
});

process.on("SIGUSR1", () => {
  serverLogger.error("SIGUSR1 received - custom signal handler");
});

process.on("SIGUSR2", () => {
  serverLogger.error("SIGUSR2 received - custom signal handler");
});
