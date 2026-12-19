import fs from "fs";
import { execSync } from "child_process";

const isCloudflare = Boolean(
  process.env.WORKERS_CI ||
    process.env.CF_PAGES ||
    process.env.CLOUDFLARE_ACCOUNT_ID ||
    fs.existsSync("/opt/buildhome")
);

execSync("node scripts/prisma-setup.mjs", { stdio: "inherit" });
execSync("npx prisma generate", { stdio: "inherit" });
execSync("node scripts/prisma-push.mjs", { stdio: "inherit" });

if (isCloudflare) {
  console.log("Cloudflare build environment detected: running opennextjs-cloudflare build...");
  execSync("npx opennextjs-cloudflare build", { stdio: "inherit" });
} else {
  execSync("npx next build", { stdio: "inherit" });
}
