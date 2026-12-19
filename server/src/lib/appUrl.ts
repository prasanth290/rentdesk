/** Where links in emails point. Set APP_URL in production. */
export const appUrl = () =>
  (
    process.env.APP_URL ??
    // On Vercel, fall back to the project's address so links work before APP_URL is set.
    (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:5173")
  ).replace(/\/$/, "");
