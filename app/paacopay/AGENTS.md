# SimpleSave

> Built with Arc Studio - money-powered apps in minutes

Project memory for future agents and humans.

## What This App Does

Testnet consumer payment app on Arc Testnet: phone number + passkey sign-in, Circle Modular Wallet, USDC balance, gasless (paymaster) sends, and Earn Kit vault deposits/withdrawals. No custom contracts and nothing deployed.

## Tech Stack

- Frontend: React 18, Vite, TypeScript, Tailwind CSS, framer-motion, sonner, react-query
- Wallet: Circle Modular Wallets (passkey smart account, ERC-4337, `paymaster: true`). wagmi/ConnectKit are installed but unused.
- Yield: `@circle-fin/earn-kit` + `@circle-fin/adapter-viem-v2` (Morpho vaults on Arc_Testnet)
- Backend: Hono (`server/`), run by Vite's plugin as a Bun child process on port 8787 and proxied at `/api`
- Chain: Arc Testnet (5042002). USDC `0x3600000000000000000000000000000000000000` (6 decimals, also gas)
- Tests: Vitest (`bun run test`)

## Key Files

- `src/lib/wallet.ts` - passkey register/login, smart account, balance, gasless send
- `src/lib/eip5792-shim.ts` - EIP-1193 provider that exposes EIP-5792 batching, so Earn Kit's `[approve, execute]` becomes one sponsored user operation
- `src/lib/earn.ts` - browser Earn Kit deposit/withdraw (never uses an API key)
- `src/lib/earn-model.ts` - UI shapes and mappers for Earn results (shared with server)
- `src/state/session.tsx` - session + in-memory wallet (credential never persisted)
- `server/app.ts` - routes: auth, `/api/earn/*` (vaults, positions, quotes)
- `server/earn.ts` - server-side Earn Kit wrapper that holds `CIRCLE_API_KEY`
- `server/store.ts` - JSON file user store (phone -> wallet address), `server/data/` is gitignored
- `tests/` - unit, API and component tests; `tests/earn-batch.live.test.ts` is opt-in (`LIVE_EARN=1`)

## Decisions

- Phone number is an unverified label (no SMS). Passkey is the authenticator. API returns only a masked phone.
- Circle API key is server-only. The Modular Wallets Client Key is public by design (`VITE_CLIENT_KEY`).
- Earn reads and quotes go through the server; Earn writes run in the browser through the EIP-5792 shim.
- Do not edit `src/onchain-facts.ts`, `src/onchain-money.ts`, `src/onchain-wait.ts`.

## Deployments

The live app is available at https://pay.paaco.xyz/app and runs on Arc Testnet. The marketing homepage is served at https://pay.paaco.xyz/. No custom contracts have been deployed.

## To Run

```bash
bun install
bun run dev
bun run test
```
