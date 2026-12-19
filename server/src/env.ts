// Load server/.env into process.env for local runs. Hosting platforms (Vercel, AWS) inject variables directly.
try {
  process.loadEnvFile();
} catch {
  /* no .env file: rely on the real environment */
}

// Neon's pooled address (host contains "-pooler") goes through PgBouncer, which Prisma
// must be told about; on serverless hosts keep one connection per copy of the server.
const raw = process.env.DATABASE_URL;
if (raw) {
  try {
    const u = new URL(raw);
    if (u.hostname.includes("-pooler") && !u.searchParams.has("pgbouncer")) {
      u.searchParams.set("pgbouncer", "true");
      if (!u.searchParams.has("connection_limit")) u.searchParams.set("connection_limit", process.env.VERCEL ? "1" : "5");
      process.env.DATABASE_URL = u.toString();
    }
  } catch {
    /* not a URL: leave it for Prisma to report */
  }
}

if (process.env.VERCEL && !process.env.S3_BUCKET) {
  console.warn("[storage] S3_BUCKET is not set: uploads will fail on Vercel (its disk is read-only).");
}
