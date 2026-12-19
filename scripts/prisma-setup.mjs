import fs from "fs";
import path from "path";

const dbUrl = process.env.DATABASE_URL || "";
const isPostgres =
  dbUrl.startsWith("postgres://") ||
  dbUrl.startsWith("postgresql://") ||
  Boolean(process.env.VERCEL) ||
  Boolean(process.env.NETLIFY) ||
  Boolean(process.env.CF_PAGES) ||
  Boolean(process.env.WORKERS_CI) ||
  fs.existsSync("/opt/buildhome");

if (isPostgres) {
  const pgSchema = path.join(process.cwd(), "prisma", "schema.postgresql.prisma");
  const targetSchema = path.join(process.cwd(), "prisma", "schema.prisma");
  if (fs.existsSync(pgSchema)) {
    fs.copyFileSync(pgSchema, targetSchema);
    console.log("Prisma: configured PostgreSQL schema for cloud/serverless.");
  }
} else {
  console.log("Prisma: using local SQLite schema.");
}
