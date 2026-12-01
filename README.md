# Paaco Pay

This repository contains the Paaco Pay marketing site and payment app:

- `/` - marketing homepage
- `/yield` - yield information page
- `/app` - payment app

## Combined frontend deployment.

The Vercel project root is this repository root. Its install command installs the marketing dependencies and the app dependencies from `app/paacopay/bun.lock`. Build both frontends and assemble their static output with:

```bash
npm run build
```

The combined output is written to `dist/`. Vercel routes `/app/*` to the payment app, `/yield` to the marketing frontend, and proxies `/api/*` to `https://api.paaco.xyz`.

For a local combined build:

```bash
npm ci
npx --yes bun@1.4.5 install --cwd app/paacopay --frozen-lockfile
npm run build
```

The API is a separate Bun service in `app/paacopay/server/`; it must be deployed separately at `api.paaco.xyz`.

## App development

For app-only development, install its dependencies and run the Vite development server from the app directory:

```bash
cd app/paacopay
bun install --frozen-lockfile
bun run dev
```

See [the app setup guide](./app/paacopay/docs/setup-guide.md) for API hosting, Vercel domain setup, and Circle Console configuration.
