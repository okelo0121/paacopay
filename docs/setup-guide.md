# SimpleSave: go-live setup guide (pay.paaco.xyz)

Target layout:

- Frontend: `https://pay.paaco.xyz` (Vercel)
- API: `https://api.paaco.xyz` (a host that can run Bun)
- Both are on the same site (`paaco.xyz`), so the default `SameSite=Lax` cookie works.

Do the steps in order. Each step says who does it.

## 1. Host the API (you)

The API is `server/index.ts` and needs the whole repository, because it imports shared code from `src/`.

1. Get the project into a Git repository (use the GitHub option in the Arc Studio **Integrations** menu, or **Download Code** and push it yourself).
2. Create a service on a host that can run Bun and has a persistent disk (Railway, Render and Fly.io all can). Point it at the repository.
3. Set the commands:
   - Install: `bun install`
   - Start: `bun run start:server`
4. Add a persistent disk and mount it at a path of your choice, for example `/data`.
5. Set these environment variables on that service (never on Vercel, never prefixed with `VITE_`):

   | Name | Value |
   | --- | --- |
   | `SESSION_SECRET` | A new random string, 32+ characters. Generate one with `openssl rand -hex 32`. |
   | `ALLOWED_ORIGINS` | `https://pay.paaco.xyz` |
   | `USER_STORE_PATH` | `/data/users.json` (a file on the persistent disk) |
   | `CIRCLE_API_KEY` | Optional. A Circle API key from Console. Raises Earn rate limits. |
   | `PORT` | Usually set by the host. If not, use `8787`. |

6. Deploy, then open `https://<host-url>/api/health`. You should see `{"ok":true}`.

## 2. Point api.paaco.xyz at the API host (you)

1. In your host's settings, add the custom domain `api.paaco.xyz`. The host shows you a DNS record (usually a CNAME).
2. In your DNS provider for `paaco.xyz`, create exactly the record the host shows.
3. Wait for DNS and the HTTPS certificate. Then check `https://api.paaco.xyz/api/health` returns `{"ok":true}`.

If you cannot use a subdomain of `paaco.xyz`, tell me. A different site needs `COOKIE_SAME_SITE=None` on the API and I will adjust the setup.

## 3. Point pay.paaco.xyz at Vercel (you)

1. Vercel dashboard > open the project that holds the SimpleSave deploy > **Settings > Domains**.
2. Add `pay.paaco.xyz`.
3. Create the DNS record Vercel shows (do not guess it; Vercel displays the exact value). Wait until Vercel marks the domain as valid.

## 4. Circle Console (you)

Use the **Testnet** view.

1. **Keys > Client Keys**: open your key. Under Applicable Platforms > Web, set **Allowed Domain** to `pay.paaco.xyz` (hostname only, no `https://`, no path).
2. **Wallets > Modular Wallets > Passkey**: set **Domain Name** to `pay.paaco.xyz`.
3. Confirm a **Gas Station** paymaster policy is active for Arc Testnet.

The Arc Studio preview uses a different hostname. While the Console fields say `pay.paaco.xyz`, passkeys will not work inside the preview. Switch the fields back, or use a second Client Key, when you need the preview again.

## 5. Rebuild and redeploy the frontend (me)

Once `https://api.paaco.xyz/api/health` works, tell me. I will:

1. Set `VITE_API_BASE_URL=https://api.paaco.xyz` in `.env`.
2. Run `bun run build`.
3. Redeploy the `dist` folder to Vercel.

If you prefer to do it yourself, set `VITE_API_BASE_URL` in the build environment and run `bun run build`, then upload `dist`.

## 6. Test end to end (you)

On `https://pay.paaco.xyz`:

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
