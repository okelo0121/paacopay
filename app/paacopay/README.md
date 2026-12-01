# paaco pay app

A testnet consumer payment app on Arc Testnet with a built-in yield feature. Sign in with a phone number and a passkey, get a wallet automatically, send USDC without paying gas, and save USDC in Morpho-powered vaults through Circle Earn Kit. In the combined frontend, the app is served at `https://pay.paaco.xyz/app`.

Built with [Arc Studio](https://studio.arc.io)

**Testnet prototype. Not investment advice. No mainnet support.**

## What you can do

- Create an account with a phone number and a passkey (no seed phrase, no browser extension).
- See your USDC balance on Arc Testnet.
- Send USDC to any address with no gas fee.
- Browse USDC vaults, deposit, track your position, and withdraw back to your wallet.

The phone number is an unverified account label. Your passkey is what protects the wallet.

## Swap and Bridge

- **Swap** USDC and EURC on Arc Testnet. You see an estimate (rate, minimum received, fees) before you confirm. Swaps are routed through a third-party aggregator and can fail if no route exists.
- **Bridge** USDC from Arc Testnet to Base Sepolia or Ethereum Sepolia. Enter a recipient address you control on the destination network. Circle delivers the USDC there, and the forwarding fee is shown before you confirm. A transfer that stops partway can be resumed.
- Network fees on Arc Testnet are sponsored for both. Both are testnet only and keyless in the browser.

## Tech stack

- React 18, Vite, TypeScript, Tailwind CSS
- Circle Modular Wallets (passkey smart accounts, gas sponsored by Circle)
- Circle Earn Kit (`@circle-fin/earn-kit`) for vault discovery, quotes, deposits, withdrawals
- Circle App Kit (`@circle-fin/app-kit`) for swap and bridge
- Hono API server (Bun), Vitest for tests

## Development

Prerequisites: [Bun](https://bun.sh) and a Circle account with Modular Wallets enabled.

```bash
bun install
bun run dev        # starts the web app and the API together
```

Other commands:

```bash
bun run test           # unit and component tests
bun run typecheck
bun run lint
bun run start:server   # run only the API (default port 8787)
```

### Environment variables

Set these in `.env` (never commit it).

| Variable | Where it is used | Purpose |
| --- | --- | --- |
| `VITE_CLIENT_KEY` | Browser | Modular Wallets Client Key from Circle Console (starts with `TEST_CLIENT_KEY:`). Public by design. |
| `VITE_CLIENT_URL` | Browser | Modular Wallets endpoint. Default: `https://modular-sdk.circle.com/v1/rpc/w3s/buidl` |
| `VITE_API_BASE_URL` | Browser | Optional. Absolute URL of the API when it is hosted on a different origin than the web app. Leave empty to use `/api` on the same origin. |
| `SESSION_SECRET` | Server only | Random string (16+ characters) used to sign session cookies. |
| `VITE_ARC_TESTNET_EURC_ADDRESS` | Browser | EURC token address on Arc Testnet, used to show EURC balances on the Swap screen. Public value. |
| `CIRCLE_API_KEY` | Server only | Optional. Raises Earn rate limits. Earn works without it. Never prefix with `VITE_`. |
| `ALLOWED_ORIGINS` | Server only | Optional. Comma-separated frontend origins allowed to call the API with cookies. Default: `https://pay.paaco.xyz`. |
| `COOKIE_SAME_SITE` | Server only | Optional. `Lax` (default) works when the API is on the same site as the app (for example `api.paaco.xyz` and `pay.paaco.xyz`). Use `None` only for a different site. |
| `USER_STORE_PATH` | Server only | Optional. Where the phone-to-wallet file is stored. Default: `server/data/users.json`. |
| `API_PORT` | Dev only | Optional. Port for the API process. Default: `8787`. |
| `RPC_PROXY_BASE_URL`, `RPC_PROXY_TOKEN`, `RPC_PROXY_CHAINS` | Server only | Optional outside Arc Studio. Provisioned by Arc Studio to route RPC calls. |

### Circle Console setup

1. In Circle Console (Testnet), go to **Keys > Client Keys** and create a Client Key. Under **Applicable Platforms > Web**, set **Allowed Domain** to the exact hostname where the app runs (for example your preview hostname).
2. Put the key in `VITE_CLIENT_KEY`.
3. Go to **Wallets > Modular Wallets > Passkey** and set **Domain Name** to the same hostname.
4. Make sure a Gas Station paymaster policy is active for Arc Testnet. Sponsored sends, deposits, and withdrawals depend on it.
5. Restart the dev server after changing `.env`.

Passkeys are bound to that hostname. If the hostname changes, update both fields.

### Funding a wallet

Your wallet needs testnet USDC to send or save, even though network fees are sponsored. Use the Circle faucet at https://faucet.circle.com (or the faucet in Arc Studio) and send USDC to the address shown on the Wallet screen.

## Limits of this prototype

- Arc Testnet only. Balances have no real value.
- Phone numbers are not verified (no SMS code). Anyone can register any number.
- Accounts are stored in a local JSON file. On a host without a persistent disk the file resets on restart; signing in again re-links your passkey to your phone number label. Use a real database before going further.
- Earn Kit is early access. Vault availability, fees, and returns can change, and returns can be zero or negative.

## Hosting the frontend and API separately

1. Deploy the workspace root to Vercel. The combined frontend serves the marketing page at `/` and this app at `/app`; the deployment install step uses this project's `bun.lock`.
2. Run the API (`bun run start:server`) on its own host, ideally on the same site (for example `api.paaco.xyz`). Set `SESSION_SECRET`, optionally `CIRCLE_API_KEY`, and `ALLOWED_ORIGINS=https://pay.paaco.xyz` on that host.
3. The Vercel config proxies `/api/*` to `https://api.paaco.xyz`; direct API configuration through `VITE_API_BASE_URL` is optional.
4. In Circle Console, set the Client Key **Allowed Domain** and the Passkey **Domain Name** to `pay.paaco.xyz`.
