# Paaco Pay: combined frontend setup guide

Target layout:

- Frontend: `https://pay.paaco.xyz` (Vercel; marketing homepage at `/`, app at `/app`)
- API: `https://api.paaco.xyz` (a host that can run Bun)
- Both are on the same site (`paaco.xyz`), so the default `SameSite=Lax` cookie works.

Do the steps in order. Each step says who does it.

## 1. Host the API (you)

The API is `app/paacopay/server/index.ts`. Configure the service root as `app/paacopay` (or run its commands from that directory); the API imports shared code from `app/paacopay/src/`.

1. Create a service on a host that can run Bun and has a persistent disk (Railway, Render and Fly.io all can). Point it at this repository and set its root directory to `app/paacopay`.
2. Set the commands:
   - Install: `bun install --frozen-lockfile`
   - Start: `bun run start:server`
3. Add a persistent disk and mount it at a path of your choice, for example `/data`.
4. Set these environment variables on that service (never on Vercel, never prefixed with `VITE_`):

   | Name | Value |
   | --- | --- |
   | `SESSION_SECRET` | A new random string, 32+ characters. Generate one with `openssl rand -hex 32`. |
   | `ALLOWED_ORIGINS` | `https://pay.paaco.xyz` |
   | `USER_STORE_PATH` | `/data/users.json` (a file on the persistent disk) |
   | `CIRCLE_API_KEY` | Optional. A Circle API key from Console. Raises Earn rate limits. |
   | `PORT` | Usually set by the host. If not, use `8787`. |

5. Deploy, then open `https://<host-url>/api/health`. You should see `{"ok":true}`.

## 2. Point api.paaco.xyz at the API host (you)

1. In your host's settings, add the custom domain `api.paaco.xyz`. The host shows you a DNS record (usually a CNAME).
2. In your DNS provider for `paaco.xyz`, create exactly the record the host shows.
3. Wait for DNS and the HTTPS certificate. Then check `https://api.paaco.xyz/api/health` returns `{"ok":true}`.

If you cannot use a subdomain of `paaco.xyz`, tell me. A different site needs `COOKIE_SAME_SITE=None` on the API and I will adjust the setup.

## 3. Deploy the combined frontend to Vercel (you)

1. Use the GitHub repository root as the Vercel project root. It contains the marketing site, `app/paacopay`, and the combined build configuration.
2. The configured build installs both frontends and publishes them together: marketing at `/`, yield at `/yield`, and the app at `/app`.
3. In **Settings > Domains**, add `pay.paaco.xyz` to this combined frontend project.
4. Create the DNS record Vercel shows (do not guess it; Vercel displays the exact value). Wait until Vercel marks the domain as valid.

Before deploying, add `VITE_CLIENT_KEY` under this Vercel project's **Settings > Environment Variables**. Use the Circle Console **Testnet Client Key** (`TEST_CLIENT_KEY:...`), set visibility to **Config** (not Secret), and enable it for Production (and Preview if you use preview deployments). This client key is public by design because Vite embeds it in the browser app. Redeploy after adding or changing it. Do not commit the key to the repository.

## 4. Circle Console (you)

Use the **Testnet** view.

1. **Keys > Client Keys**: open your key. Under Applicable Platforms > Web, set **Allowed Domain** to `pay.paaco.xyz` (hostname only, no `https://`, no path).
2. **Wallets > Modular Wallets > Passkey**: set **Domain Name** to `pay.paaco.xyz`.
3. Confirm a **Gas Station** paymaster policy is active for Arc Testnet.

The Arc Studio preview uses a different hostname. While the Console fields say `pay.paaco.xyz`, passkeys will not work inside the preview. Switch the fields back, or use a second Client Key, when you need the preview again.

## 5. Build and redeploy the combined frontend (you)

Once `https://api.paaco.xyz/api/health` works:

1. Deploy the repository root to Vercel. Its install command installs both frontend projects; its build compiles both sites and combines them in `dist`.
2. The Vercel rewrite proxies same-origin `/api/*` requests to `https://api.paaco.xyz`; leave `VITE_API_BASE_URL` unset unless you specifically want direct API requests.

For a local build, run `npm ci` from the repository root, run `npx --yes bun@1.4.5 install --cwd app/paacopay --frozen-lockfile`, then run `npm run build` from the repository root.

## 6. Test end to end (you)

On `https://pay.paaco.xyz/app`:

1. Create an account with a phone number such as `+1 415 555 0100`. Approve the passkey prompt.
2. Copy your wallet address and fund it with testnet USDC from https://faucet.circle.com.
3. Check the balance appears, then send 1 USDC to another address you control. The explorer link should open.
4. Open the Save tab, deposit 1 USDC into a vault, then withdraw it.
5. Reload the page. You should see "Welcome back" and an Unlock button, and a passkey prompt should unlock it.

## Troubleshooting

| Symptom | Likely cause |
| --- | --- |
| `SecurityError` on the passkey prompt | Passkey Domain Name is not exactly `pay.paaco.xyz`. |
| `Invalid credentials` / 401 when creating the passkey | Client Key Allowed Domain is not `pay.paaco.xyz`. |
| Sign-in page says "Request failed" or nothing happens | `VITE_API_BASE_URL` missing in the build, or the API is down. Check `/api/health`. |
| Browser console shows a CORS error | `ALLOWED_ORIGINS` on the API is not exactly `https://pay.paaco.xyz` (no trailing path). |
| You are signed out after every reload | Cookie blocked. Make sure the API is on `*.paaco.xyz` and served over HTTPS. |
| Accounts disappear after an API restart | `USER_STORE_PATH` is not on a persistent disk. |
| Send or deposit fails with a paymaster or `AA33` error | No active Gas Station policy for Arc Testnet. |
