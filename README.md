# Mrinjoy Work

Internal IP Case Manager for Mrinjoy & Partners (`https://work.mrinjoypartners.in`).

## Stack

- React JS (no TypeScript, ES modules, bundled with esbuild)
- Tailwind CSS v4
- Framer Motion (`framer-motion`)
- Cloudflare Workers with Static Assets
- Neon Postgres (Singapore)
- Resend (email notifications)

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.dev.vars.example` to `.dev.vars` and fill in `NEON_DATABASE_URL` and `RESEND_API_KEY`.
3. Run database migrations:
   ```bash
   npm run migrate
   ```
4. Create the initial `dev` account (run once locally):
   ```bash
   npm run create-dev
   ```
5. Start local dev server:
   ```bash
   npm run dev
   ```

## Scripts

- `npm run build` — Build Tailwind CSS and bundle frontend JS
- `npm run dev` — Build and start `wrangler dev`
- `npm run migrate` — Apply pending SQL migrations in `db/migrations/`
- `npm run create-dev` — Create the first `dev` user account interactively
- `npm test` — Run unit tests (`node --test "tests/*.test.js"`)
- `npm run deploy` — Build and deploy to Cloudflare Workers

## PBKDF2 Benchmark (100,000 iterations, SHA-256)

- **Local Node.js (`scripts/benchmark-pbkdf2.mjs`):** min `16.01 ms`, avg `16.63 ms`, max `18.29 ms` (10 runs)
- **Cloudflare Worker (`GET /api/auth/benchmark`):** *pending measurement inside Worker runtime*
