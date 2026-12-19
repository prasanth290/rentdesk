// Load server/.env into process.env for local runs. Hosting platforms (Vercel) inject variables directly.
try {
  process.loadEnvFile();
} catch {
  /* no .env file: rely on the real environment */
}
