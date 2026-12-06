# Service Setup Guide (`mrinjoywork`)

This guide walks through setting up every external service and configuration required by [plan.md](plan.md) (human steps **H1–H12**, local `.dev.vars`, and Cloudflare security rules) so we can run migrations, test auth, send emails, and deploy cleanly.

> **Security rule:** Never paste `NEON_DATABASE_URL`, `RESEND_API_KEY`, passwords, or your `age` secret key into git-tracked files or chat. Put local secrets only in `.dev.vars` (which is gitignored) and production secrets in Cloudflare / GitHub Secrets.

---

## Quick Checklist (Order of Setup)

1. [GitHub private repo (`H1`)](#1-github-private-repository-h1)
2. [Neon Postgres in Singapore (`H2`)](#2-neon-postgres-h2) + [Local `.dev.vars`](#3-local-devvars-setup) *(needed right now for Phase 2)*
3. [Cloudflare Worker from Git (`H3`, `H4`)](#4-cloudflare-worker-from-git-h3--h4)
4. [Resend email + Cloudflare DNS (`H5`, `H6`)](#5-resend-email-and-cloudflare-dns-h5--h6)
5. [Custom domain `work.mrinjoypartners.in` (`H7`)](#6-custom-domain-h7)
6. [Cloudflare Zero Trust Access (`H8`) & WAF Rate Limit](#7-cloudflare-zero-trust-access-h8--waf-rate-limit)
7. [First `dev` account (`H9`) & internal reminder recipients (`H10`)](#8-dev-account-h9--team-recipients-h10)
8. [Cloudflare R2 + `age` key + GitHub Secrets for backups (`H12`)](#9-nightly-backups-r2--github-secrets-h12)

---

## 1. GitHub Private Repository (`H1`)

Your local git config already points `origin` to `https://github.com/anonically22/mrinjoywork.git`.

1. Go to [github.com/new](https://github.com/new).
2. **Repository name:** `mrinjoywork`
3. **Visibility:** **Private**
4. Do **not** initialize with a README, `.gitignore`, or license (since we already have files locally).
5. Click **Create repository**.

*(Once Phase 1 is committed locally, we will push `main` to `origin`.)*

---

## 2. Neon Postgres (`H2`)

1. Sign in or create an account at [neon.tech](https://neon.tech).
2. Click **Create project**:
   - **Project name:** `mrinjoywork`
   - **Postgres version:** Latest available (e.g. `17`) — **write down this major version number**; you will need it for `pg_dump` in Phase 8.
   - **Cloud provider & Region:** AWS **Asia Pacific (Singapore)** (`aws-ap-southeast-1`) — or the closest available region.
3. After the project initializes, open **Dashboard -> Connection Details**:
   - **Branch:** `main`
   - **Database:** `neondb` (default)
   - **Role:** `neondb_owner` (default)
   - **Connection pooling:** Toggle **ON / Pooled connection** (the hostname will contain `-pooler`, e.g. `ep-xxxx-pooler.ap-southeast-1.aws.neon.tech`).
4. Copy the pooled connection string. It looks like:
   ```text
   postgresql://neondb_owner:PASSWORD@ep-xxxx-pooler.ap-southeast-1.aws.neon.tech/neondb?sslmode=require
   ```

---

## 3. Local `.dev.vars` Setup

Wrangler and the local scripts (`npm run migrate`, `npm run create-dev`) read secrets from `.dev.vars` at the project root.

1. In `d:\DEV\Web\mrinjoywork`, copy `.dev.vars.example` to `.dev.vars`:
   ```powershell
   Copy-Item .dev.vars.example .dev.vars
   ```
2. Open `.dev.vars` and paste your real **Neon pooled connection string**:
   ```env
   NEON_DATABASE_URL=postgresql://neondb_owner:YOUR_PASSWORD@ep-xxxx-pooler.ap-southeast-1.aws.neon.tech/neondb?sslmode=require
   RESEND_API_KEY=re_dummy_for_local_only
   ```
   *(Replace `RESEND_API_KEY` with your real Resend key once step 5 is done.)*
3. Confirm `.dev.vars` is never staged by git (`git status` should not show it because it is in `.gitignore`).

---

## 4. Cloudflare Worker from Git (`H3` & `H4`)

1. Log in to the [Cloudflare Dashboard](https://dash.cloudflare.com).
2. Go to **Workers & Pages** -> **Create** -> **Continue with GitHub** (or **Import a repository**).
3. Authorize GitHub if needed and select the private repo **`mrinjoywork`**.
4. Configure the build settings:
   - **Project / Worker name:** `mrinjoywork`
   - **Production branch:** `main`
   - **Build command:** `npm run build`
   - **Deploy command:** `npx wrangler deploy`
5. Click **Save and Deploy** (or create without connecting a domain yet).
   - **Important (`H3`):** Do **not** attach the custom domain yet until the app and auth are ready, or wait until step 6.
6. Add the database secret (`H4`):
   - Open your Worker **`mrinjoywork`** -> **Settings** -> **Variables and Secrets** -> **Add**.
   - **Type:** `Secret`
   - **Variable name:** `NEON_DATABASE_URL`
   - **Value:** Your Neon **pooled** connection string from step 2.
   - Click **Save / Deploy**.

### Note on `MAIL_REPLY_TO` in `wrangler.jsonc`

Open `wrangler.jsonc` and replace `REPLACE_WITH_YOUR_GMAIL` in `vars.MAIL_REPLY_TO` with the Gmail address where client replies should arrive (e.g. `mrinjoypartners@gmail.com`). We can also update this for you as soon as you tell us which email address to use.

---

## 5. Resend Email and Cloudflare DNS (`H5` & `H6`)

The app sends mail from `reminders@mrinjoypartners.in` using Resend's HTTPS API. No mailbox is needed for `reminders@mrinjoypartners.in`; replies go to `MAIL_REPLY_TO`.

### 5.1 Add and verify domain in Resend (`H5`)

1. Sign in at [resend.com](https://resend.com).
2. Go to **Domains** -> **Add Domain**.
3. Enter **`mrinjoypartners.in`** (pick the region closest to India, e.g., Tokyo `ap-northeast-1` if available, or default).
4. Resend will show DNS records to add (typically:
   - A **DKIM** `TXT` record like `resend._domainkey`
   - An **SPF** `TXT` record on a subdomain like `send`
   - An **MX** record on the `send` subdomain for bounce handling
   - Optionally a **DMARC** `TXT` record `_dmarc`).
5. Open **Cloudflare Dashboard** -> select zone **`mrinjoypartners.in`** -> **DNS -> Records**.
6. Add every record Resend gives you:
   - **Proxy status:** Make sure **Proxied is OFF (DNS only, grey cloud)** for any record that has a proxy toggle.
   - **Careful:** Add the SPF/MX records on the **exact hostname/subdomain Resend specifies** (usually `send`), so you do **not** overwrite your root `@` MX records if you already receive email on `@mrinjoypartners.in`. If you add/merge a root SPF record, merge `include:...` rather than creating a second `v=spf1` TXT record.
7. Return to Resend -> **Domains** and click **Verify DNS Records**. Wait until the domain status turns **Verified** (usually 1–10 minutes).

### 5.2 Create Resend API key (`H6`)

1. In Resend, go to **API Keys** -> **Create API Key**.
2. **Name:** `mrinjoywork-prod`
3. **Permission:** **Sending access**
4. **Domain:** `mrinjoypartners.in` (recommended, scopes key to your domain).
5. Copy the key (`re_...`) immediately (Resend shows it once).
6. Add it in **two** places:
   - **Cloudflare Worker (`mrinjoywork`):** **Settings -> Variables and Secrets -> Add -> Secret**:
     - Name: `RESEND_API_KEY`
     - Value: `re_...`
   - **Local `.dev.vars`:** replace `re_dummy_for_local_only` with your real `re_...` key (only when you are ready to test email sending locally in Phase 7).

---

## 6. Custom Domain (`H7`)

1. In **Cloudflare Dashboard** -> **Workers & Pages** -> **`mrinjoywork`** -> **Settings** -> **Domains & Routes**.
2. Click **Add** -> **Custom Domain**.
3. Enter **`work.mrinjoypartners.in`** and confirm. Cloudflare automatically creates the DNS record and issues the TLS certificate.

> **Important conflict check:** `plan.md` notes not to configure the domain in **both** `wrangler.jsonc` (`routes`) and the Dashboard (`H7`). If you attach `work.mrinjoypartners.in` in the Cloudflare Dashboard as above (`H7`), we will remove the `"routes"` block from `wrangler.jsonc` before deploying so Wrangler and Dashboard do not conflict.

---

## 7. Cloudflare Zero Trust Access (`H8`) & WAF Rate Limit

Cloudflare Access sits in front of `https://work.mrinjoypartners.in` so unauthorized users cannot even reach the app login page.

### 7.1 Cloudflare Access (`H8`)

1. Open **Cloudflare Dashboard** -> **Zero Trust** (left sidebar).
2. If first time: choose a **Team name** (e.g. `mrinjoypartners`) and select the **Free** plan (up to 50 users; Cloudflare may ask for a payment method with \$0 charge).
3. Go to **Access -> Applications -> Add an application -> Self-hosted**.
4. Configure the application:
   - **Application name:** `Mrinjoy Work`
   - **Session Duration:** `24 hours`
   - **Application domain:**
     - Subdomain: `work`
     - Domain: `mrinjoypartners.in`
     - Path: *(leave blank)*
5. Click **Next** to configure the **Policy**:
   - **Policy name:** `Approved Staff`
   - **Action:** `Allow`
   - **Configure rules -> Include:**
     - Selector: **Emails**
     - Value: add every approved staff email address (yours + team members).
6. **Authentication:** ensure **One-time PIN** is enabled (enabled by default in Zero Trust).
7. Save the application.

### 7.2 WAF Rate Limiting Rule on Login (Section 5.3)

As an extra layer on top of the app's 5-strike account lockout:

1. Open **Cloudflare Dashboard** -> select zone **`mrinjoypartners.in`**.
2. Go to **Security -> WAF -> Rate limiting rules -> Create rule**.
3. Configure:
   - **Rule name:** `Limit Login Attempts`
   - **If incoming requests match:**
     - `Hostname` **equals** `work.mrinjoypartners.in`
     - **AND** `URI Path` **equals** `/api/auth/login`
     - **AND** `Request Method` **equals** `POST`
   - **With the same characteristics:** `IP`
   - **Rate:** e.g. `10` requests per `1 minute` (or the lowest period available on Free plan, 10 seconds / 1 minute)
   - **Then take action:** `Block` (duration: 10 seconds / 1 minute)
4. Click **Deploy**.

---

## 8. Dev Account (`H9`) & Team Recipients (`H10`)

- **`H9` (First `dev` user):** Once Phase 3 is built, you will run `npm run create-dev` locally in your terminal. It will prompt interactively for:
  - Username (e.g. `mrinjoy` or `anirbaan`)
  - Full name
  - Email address
  - Password (hidden input, never stored in plain text or shared with the agent)
- **`H10` (Two internal team reminder recipients):** Decide the **two names and email addresses** that should receive the daily 08:00 IST deadline alert emails. Once Phase 7 is ready, you can add them in **Settings -> Notification Recipients** (or give us the two emails to verify).

---

## 9. Nightly Backups: R2 + GitHub Secrets (`H12`)

Needed for **Phase 8 (Backups)**.

### 9.1 Create R2 Bucket

1. In **Cloudflare Dashboard** -> **R2 Object Storage** -> **Create bucket**.
2. **Bucket name:** `mrinjoywork-backups`
3. **Location:** Automatic (or APAC).
4. Click **Create bucket**.

### 9.2 Create Cloudflare API Token & Copy Account ID

1. In **Cloudflare Dashboard**, copy your **Account ID** (visible on the right sidebar of Workers & Pages or R2 Overview).
2. Go to **My Profile -> API Tokens -> Create Token** (or **Account API Tokens**):
   - Use **Create Custom Token**
   - **Permissions:** `Account` -> `Workers R2 Storage` -> `Edit`
   - **Account Resources:** Include -> your account
   - Click **Continue to summary -> Create Token**, and copy the token (`CLOUDFLARE_API_TOKEN`).

### 9.3 Generate an `age` Encryption Keypair

Install [`age`](https://github.com/FiloSottile/age/releases) locally (on Windows with winget: `winget install FiloSottile.age`) and run:

```powershell
age-keygen -o mrinjoywork-backup-key.txt
```

- The file contains:
  - `# public key: age1...` -> copy this `age1...` string for GitHub Secrets (`BACKUP_AGE_PUBLIC_KEY`).
  - `AGE-SECRET-KEY-1...` -> **store this securely in your password manager** and delete the `.txt` file from the repo folder so it is never committed. You only need this private key when restoring a backup.

### 9.4 Add GitHub Repository Secrets

Go to **GitHub -> `mrinjoywork` -> Settings -> Secrets and variables -> Actions -> New repository secret** and add all four:

| Secret name | Value |
|---|---|
| `NEON_DATABASE_URL` | Your Neon pooled (or direct) connection string |
| `CLOUDFLARE_API_TOKEN` | Token with `Workers R2 Storage:Edit` permission |
| `CLOUDFLARE_ACCOUNT_ID` | Your Cloudflare Account ID |
| `BACKUP_AGE_PUBLIC_KEY` | Your `age1...` public key |

---

## What We Need Right Now to Continue

To move immediately into **Phase 2 (Database)** and **Phase 3 (Auth)**:
1. Complete **Section 2 (Neon)** and **Section 3 (`.dev.vars`)** so `NEON_DATABASE_URL` is ready on your machine.
2. Share your Gmail address for `MAIL_REPLY_TO` in `wrangler.jsonc` (optional now, required before deploy).

Confirm once `.dev.vars` has `NEON_DATABASE_URL` set (or let me know if you want me to write the Phase 2 migrations + `migrate.mjs` first so you can run `npm run migrate` right after).
