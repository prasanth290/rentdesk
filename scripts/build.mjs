// Builds the app for hosting.
//
//   node scripts/build.mjs server   → server/dist/index.js, a normal Node server (AWS, any VPS, Docker)
//                                      run with: node server/dist/index.js  (screens: client/dist)
//   node scripts/build.mjs vercel   → .vercel/output, Vercel's prebuilt format (screens + one function)
//
// The same Express app is used in both; only the entry point differs.
import { build } from "esbuild";
import { execSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const mode = process.argv[2] ?? "server";
const run = (cmd, env = {}) => execSync(cmd, { cwd: ROOT, stdio: "inherit", env: { ...process.env, ...env } });

// Bundled server code runs as ES modules, but some dependencies are CommonJS and expect these.
const banner = [
  'import { createRequire as __cr } from "node:module";',
  'import { fileURLToPath as __fu } from "node:url";',
  'import { dirname as __dn } from "node:path";',
  "const require = __cr(import.meta.url);",
  "const __filename = __fu(import.meta.url);",
  "const __dirname = __dn(__filename);",
].join("\n");

async function bundle(entry, outfile) {
  await build({
    entryPoints: [path.join(ROOT, entry)],
    outfile,
    bundle: true,
    platform: "node",
    target: "node20",
    format: "esm",
    sourcemap: "linked",
    banner: { js: banner },
    // Prisma ships a native query engine next to its generated code, so it stays a real package.
    external: ["@prisma/client", ".prisma/client"],
    logLevel: "warning",
  });
}

function prismaGenerate() {
  run("npx prisma generate --schema server/prisma/schema.prisma");
}

/** Apply database migrations. Uses DIRECT_URL, or Neon's direct address derived from a pooled one. */
function migrate() {
  let url = process.env.DIRECT_URL || process.env.DATABASE_URL;
  if (!url) {
    console.error(
      "\n[build] DATABASE_URL is not set for this deployment.\n" +
        "        Vercel → Project → Settings → Environment Variables → add DATABASE_URL\n" +
        "        (Neon pooled address), tick Production and Preview, Save, then Redeploy.\n",
    );
    process.exit(1);
  }
  const u = new URL(url);
  if (!process.env.DIRECT_URL) u.hostname = u.hostname.replace("-pooler", "");
  // A sleeping Neon database takes a few seconds to wake (longer from a build machine on another
  // continent), so allow a generous connect timeout and retry a few times before giving up.
  if (!u.searchParams.has("connect_timeout")) u.searchParams.set("connect_timeout", "30");
  url = u.toString();
  const attempts = 4;
  for (let i = 1; i <= attempts; i++) {
    try {
      run("npx prisma migrate deploy --schema server/prisma/schema.prisma", { DATABASE_URL: url });
      return;
    } catch (err) {
      if (i === attempts) throw err;
      const wait = 5 * i;
      console.warn(`\n[build] migration attempt ${i} failed (database may be waking up); retrying in ${wait}s…\n`);
      execSync(process.platform === "win32" ? `ping -n ${wait + 1} 127.0.0.1 >NUL` : `sleep ${wait}`);
    }
  }
}

if (mode === "server") {
  prismaGenerate();
  run("npm run build -w client");
  await bundle("server/src/index.ts", path.join(ROOT, "server/dist/index.js"));
  console.log("\nBuilt server/dist/index.js and client/dist. Start with: NODE_ENV=production node server/dist/index.js");
} else if (mode === "vercel") {
  const OUT = path.join(ROOT, ".vercel/output");
  const FUNC = path.join(OUT, "functions/api.func");
  rmSync(OUT, { recursive: true, force: true });

  prismaGenerate();
  // Migrations run on production deploys (or when MIGRATE_ON_BUILD=1), never on preview builds.
  if (process.env.VERCEL_ENV === "production" || process.env.MIGRATE_ON_BUILD === "1") migrate();
  else console.log("[build] skipping database migrations (not a production deploy)");

  run("npm run build -w client");
  cpSync(path.join(ROOT, "client/dist"), path.join(OUT, "static"), { recursive: true });

  await bundle("server/src/vercel.ts", path.join(FUNC, "index.mjs"));
  // Prisma's client and its engine for Vercel's Linux (plus this machine's, for local testing).
  const skip = (src) => !/\.tmp\d*$/.test(src);
  cpSync(path.join(ROOT, "node_modules/@prisma/client"), path.join(FUNC, "node_modules/@prisma/client"), { recursive: true, filter: skip });
  cpSync(path.join(ROOT, "node_modules/.prisma/client"), path.join(FUNC, "node_modules/.prisma/client"), { recursive: true, filter: skip });
  writeFileSync(path.join(FUNC, "package.json"), JSON.stringify({ type: "module" }));
  writeFileSync(
    path.join(FUNC, ".vc-config.json"),
    JSON.stringify(
      {
        runtime: "nodejs22.x",
        handler: "index.mjs",
        launcherType: "Nodejs",
        shouldAddHelpers: false, // keep the raw request body intact (Razorpay webhook signature)
        supportsResponseStreaming: false,
        maxDuration: 60,
        regions: [process.env.VERCEL_FUNCTION_REGION || "sin1"], // next to the Neon database (Singapore)
      },
      null,
      2,
    ),
  );

  const security = {
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
    "Permissions-Policy": "camera=(self), geolocation=(), microphone=()",
  };
  writeFileSync(
    path.join(OUT, "config.json"),
    JSON.stringify(
      {
        version: 3,
        routes: [
          { src: "/(.*)", headers: security, continue: true },
          { src: "/assets/(.*)", headers: { "Cache-Control": "public, max-age=31536000, immutable" }, continue: true },
          // Server: the original path travels in ?__path= (see server/src/vercel.ts).
          { src: "^/((?:api|files)(?:/.*)?)$", dest: "/api?__path=/$1" },
          { handle: "filesystem" },
          // Everything else is a screen of the single-page app.
          { src: "/(.*)", dest: "/index.html" },
        ],
        // Scheduled jobs. Vercel's free plan allows once a day; on Pro use "*/15 * * * *".
        crons: [{ path: "/api/cron/run", schedule: process.env.CRON_SCHEDULE || "30 2 * * *" }],
      },
      null,
      2,
    ),
  );
  if (!existsSync(path.join(OUT, "static/index.html"))) throw new Error("client build missing");
  console.log("\nBuilt .vercel/output");
} else {
  console.error(`Unknown mode "${mode}". Use "server" or "vercel".`);
  process.exit(1);
}
