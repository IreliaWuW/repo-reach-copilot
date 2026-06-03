import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import path from "node:path";

import { getDatabasePath, projectRoot } from "./database-url.mjs";

const migrationsPath = path.join(projectRoot, "prisma", "migrations");
const databasePath = getDatabasePath();

function runPrismaGenerate() {
  const prismaCli = path.join(
    projectRoot,
    "node_modules",
    "prisma",
    "build",
    "index.js",
  );
  const result = spawnSync(process.execPath, [prismaCli, "generate"], {
    cwd: projectRoot,
    stdio: "inherit",
  });

  if (result.status !== 0) {
    throw new Error("Prisma client generation failed.");
  }
}

function getMigrationFolders() {
  if (!existsSync(migrationsPath)) {
    return [];
  }

  return readdirSync(migrationsPath, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
}

function applyMigration(db, migrationName) {
  const alreadyApplied = db
    .prepare("SELECT name FROM _repo_reach_migrations WHERE name = ?")
    .get(migrationName);

  if (alreadyApplied) {
    console.log(`Skipped ${migrationName}; already applied.`);
    return;
  }

  const migrationFile = path.join(migrationsPath, migrationName, "migration.sql");
  const migrationSql = readFileSync(migrationFile, "utf8");

  db.exec("BEGIN");

  try {
    db.exec(migrationSql);
    db.prepare(
      "INSERT INTO _repo_reach_migrations (name, appliedAt) VALUES (?, ?)",
    ).run(migrationName, new Date().toISOString());
    db.exec("COMMIT");
    console.log(`Applied ${migrationName}.`);
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

mkdirSync(path.dirname(databasePath), { recursive: true });

const db = new DatabaseSync(databasePath);
db.exec("PRAGMA foreign_keys = ON");
db.exec(`
  CREATE TABLE IF NOT EXISTS _repo_reach_migrations (
    name TEXT NOT NULL PRIMARY KEY,
    appliedAt TEXT NOT NULL
  );
`);

try {
  for (const migrationName of getMigrationFolders()) {
    applyMigration(db, migrationName);
  }
} finally {
  db.close();
}

runPrismaGenerate();
console.log(`Database is ready at ${databasePath}.`);
