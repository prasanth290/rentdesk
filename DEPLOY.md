# Putting the app online

The same code runs in two ways:

| | Use it for | Build | What runs |
|---|---|---|---|
| **Vercel** | testing, every change goes live automatically | `npm run build:vercel` (Vercel runs this itself) | screens + one serverless function; Vercel Cron for timed jobs |
| **Any Node server** (AWS, VPS, Docker) | production later | `npm run build`, then `NODE_ENV=production npm start` | one process: screens, API and the 15-minute jobs |

Never paste passwords or keys into chat. Type them into Vercel's or AWS's own settings pages.

---

## A. Test site on Vercel

### 1. A separate test database (Neon branch), recommended

So testing never touches real business data.

1. Neon dashboard → your project → **Branches** → **Create branch**, name it `test`, from `main`.
2. Open the branch → **Connect** → turn **Connection pooling ON** → copy the address. This is the test `DATABASE_URL` (its host contains `-pooler`).

### 2. Amazon S3 bucket for uploaded files

1. AWS console → **S3** → **Create bucket**
   - Name: e.g. `rentdesk-files-test` (must be unique worldwide)
   - Region: **Asia Pacific (Mumbai) ap-south-1**
   - Keep **Block all public access** ON (files are only opened through signed links)
2. AWS console → **IAM** → **Users** → **Create user** `rentdesk-vercel-test` (no console access).
   Then **Add permissions → Create inline policy → JSON**, paste (change the bucket name):
   ```json
   {
     "Version": "2012-10-17",
     "Statement": [{
       "Effect": "Allow",
       "Action": ["s3:PutObject", "s3:GetObject"],
       "Resource": "arn:aws:s3:::rentdesk-files-test/*"
     }]
   }
   ```
3. That user → **Security credentials** → **Create access key** → "Application running outside AWS" → keep the two values for step 4.

**No AWS card yet? Use Supabase Storage for testing** (free, no card): supabase.com → new project
→ **Storage → New bucket** (private) → **Project Settings → Storage → S3 Connection** → create an
access key. Use its endpoint, region and keys in the table below. (Don't use the names
`AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` on Vercel: Vercel reserves them.)

### 3. Code on GitHub

Create a **private** repository and push this project to it (Claude can do the push once the empty repository exists and you're signed in to GitHub on this computer).

### 4. Vercel project

1. vercel.com → **Add New → Project** → import the GitHub repository.
2. Framework preset: **Other**. Leave build settings empty: `vercel.json` supplies them.
3. **Environment Variables** (Production and Preview):

   | Name | Value |
   |---|---|
   | `DATABASE_URL` | Neon test branch, pooled address |
   | `NODE_ENV` | `production` |
   | `S3_BUCKET` | your bucket name |
   | `S3_REGION` | `ap-south-1` (Supabase: your project's region, e.g. `ap-south-1`) |
   | `S3_ACCESS_KEY_ID` / `S3_SECRET_ACCESS_KEY` | from step 2.3 (or Supabase's S3 access key) |
   | `S3_ENDPOINT` | **Supabase only**: Project Settings → Storage → S3 Connection → Endpoint |
   | `CRON_SECRET` | any random string, 16+ characters |
   | `PLATFORM_ADMIN_EMAILS` | your email |
   | `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` | Gmail app password (optional) |
   | `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` | `rzp_test_` keys (optional) |
   | `APP_URL` | optional; defaults to the Vercel address |

4. **Deploy**. Variables only reach *new* builds: after adding or changing one, open
   **Deployments → ⋯ → Redeploy**. Database migrations run automatically on production deploys (not on preview deploys).
5. After the first deploy: **Settings → Cron Jobs** should list `/api/cron/run`. On the free (Hobby) plan it runs once a day; on Pro set the env var `CRON_SCHEDULE` to `*/15 * * * *` and redeploy.

Vercel's Hobby plan is fine for testing, but it is for non-commercial use. Paying customers need Pro, or the AWS setup below.

### 5. Razorpay webhook (when payments are being tested)

Razorpay Dashboard (Test Mode) → **Webhooks → Add New Webhook**
- URL: `https://<your-vercel-address>/api/billing/webhook`
- Secret: choose one, and add it in Vercel as `RAZORPAY_WEBHOOK_SECRET`
- Events: `subscription.authenticated`, `subscription.activated`, `subscription.charged`, `subscription.pending`, `subscription.halted`, `subscription.cancelled`, `subscription.completed`

### 6. Existing uploaded files (only if this site uses data that already has files)

With `S3_BUCKET` and the AWS keys in `server/.env` on this computer:
```
cd server
npx tsx scripts/copy-uploads-to-s3.ts          # shows what would be copied
npx tsx scripts/copy-uploads-to-s3.ts --copy   # copies (nothing is deleted locally)
```

---

## B. Production later (AWS or similar)

`npm run build` produces `server/dist/index.js` and `client/dist`. One command serves everything:

```
NODE_ENV=production PORT=8080 node server/dist/index.js
```

Typical AWS shapes, simplest first:
- **AWS App Runner** or **Elastic Beanstalk**: point it at the repository, build `npm ci && npm run build`, start `npm start`.
- **EC2 / Lightsail** server: same commands, behind Nginx or a load balancer with HTTPS.

Settings are the same as above. The 15-minute jobs run inside the server, so no cron is needed. For several copies of the server, set `DISABLE_SCHEDULER=1` on all but one, or call `POST /api/cron/run` from EventBridge with `Authorization: Bearer <CRON_SECRET>`. On AWS, an IAM role can replace the access keys.
