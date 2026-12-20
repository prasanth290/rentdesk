/** Live website (Vercel, or NODE_ENV=production on any server): secure cookies, HSTS. */
export const isProduction = process.env.NODE_ENV === "production" || !!process.env.VERCEL;
