import { execSync } from "child_process";

const dbUrl = process.env.DATABASE_URL || "";
if (dbUrl.startsWith("postgres://") || dbUrl.startsWith("postgresql://")) {
  try {
    console.log("Prisma: pushing schema to PostgreSQL...");
    execSync("npx prisma db push --skip-generate", { stdio: "inherit" });
  } catch (err) {
    console.warn("Prisma db push warning (continuing build):", err);
  }
}
