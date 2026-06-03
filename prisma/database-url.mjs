import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const projectRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);

function readEnvFile(fileName) {
  const envPath = path.join(projectRoot, fileName);

  if (!existsSync(envPath)) {
    return undefined;
  }

  const envLines = readFileSync(envPath, "utf8").split(/\r?\n/);
  const databaseLine = envLines.find((line) =>
    line.trim().startsWith("DATABASE_URL="),
  );

  if (!databaseLine) {
    return undefined;
  }

  const rawValue = databaseLine.slice(databaseLine.indexOf("=") + 1).trim();
  return rawValue.replace(/^["']|["']$/g, "");
}

export function getDatabaseUrl() {
  return (
    process.env.DATABASE_URL ??
    readEnvFile(".env.local") ??
    readEnvFile(".env") ??
    "file:./dev.db"
  );
}

export function getDatabasePath() {
  const databaseUrl = getDatabaseUrl();

  if (!databaseUrl.startsWith("file:")) {
    throw new Error(
      "Repo Reach Copilot expects DATABASE_URL to use a local file: SQLite URL.",
    );
  }

  const filePath = databaseUrl.slice("file:".length);

  if (filePath === ":memory:") {
    throw new Error("Use a file-backed SQLite database for the local MVP.");
  }

  return path.isAbsolute(filePath)
    ? filePath
    : path.resolve(projectRoot, filePath);
}
