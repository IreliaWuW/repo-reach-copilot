-- Store full README text after a project is analyzed.

ALTER TABLE "Project" ADD COLUMN "readmeText" TEXT;
