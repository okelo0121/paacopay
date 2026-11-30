## Implementation Plan: SimpleSave

### Summary
SimpleSave is a testnet consumer wallet on Arc Testnet. Users sign in with a phone number and a passkey, get a Circle Modular Wallet, send USDC gaslessly, and deposit into / withdraw from Morpho vaults via Earn Kit. The Earn screen is labeled "Prototype / Testnet - not investment advice".

### Circle Console setup (required before passkeys work)
Testnet selected. Use this exact hostname in both domain fields: `i5lysblzb7r4dhb3i0ogc.preview.studio.arc.io`

`VITE_CLIENT_URL` is pre-filled in `.env`; only `VITE_CLIENT_KEY` must be pasted.

1. Circle Console > Keys > Client Keys: create a Client Key. Under Applicable Platforms > Web, set Allowed Domain to `i5lysblzb7r4dhb3i0ogc.preview.studio.arc.io`.
2. Paste the key into `VITE_CLIENT_KEY` in `.env` (`TEST_CLIENT_KEY:...`, shown once).
3. Console > Wallets > Modular Wallets > Passkey: set Domain Name to the same hostname.
4. Confirm a Gas Station paymaster policy is active for Arc Testnet.
5. Restart the dev server and test passkey registration in the preview.

Do not use localhost or parent-only domains. A new sandbox means a new hostname; update both fields.

### Architecture
- Blockchain: Arc Testnet only (chain 5042002). USDC (0x3600000000000000000000000000000000000000) is gas and unit of account. Chain facts from `@/onchain-facts`, amounts via `@/onchain-money`. Show only the 6-decimal ERC-20 balance. No mainnet, no contract deployment.
- Contract: none. Yield via `@circle-fin/earn-kit` (Morpho vaults).
- Wallet/auth: Circle Modular Wallets (passkey smart account): `toPasskeyTransport`, `toWebAuthnCredential`, `toModularTransport` (`${VITE_CLIENT_URL}/arcTestnet`), `toCircleSmartAccount`. Register with phone as username; sign in with `WebAuthnMode.Login`. Phone number is an unverified account label; the passkey is the authenticator. Credential held in memory only (no localStorage); passkey re-prompted after reload before signing.
- Backend: Hono app in `server/`, mounted into Vite as middleware (single process in preview), also runnable standalone with Bun. Holds `CIRCLE_API_KEY` (server-only), JSON file user store (phone -> smart account address), HMAC-signed httpOnly session cookie, and Earn read proxy (exploreVaults, getVaults, getPosition, quotes) using EarnKit with the API key. Session is convenience, not a security boundary.
- Gas sponsorship: Send = `bundlerClient.sendUserOperation({ calls, paymaster: true })` with `encodeTransfer`. Deposit/withdraw = EarnKit in the browser (no API key; SDK rejects keys in browsers) via `createViemAdapterFromProvider` with a thin EIP-1193 shim over Circle's `EIP1193Provider` implementing EIP-5792 (`wallet_getCapabilities`, `wallet_sendCalls`, `wallet_getCallsStatus`) mapped to one sponsored user operation, so Earn Kit's automatic [approve, execute] batching becomes a single passkey prompt.
- Spike gate: not yet confirmed that the viem adapter batching detects the 5792 shim. Fallbacks in order: (a) thin custom adapter exposing the same batch capability; (b) server EarnKit captures prepared [approve, execute] calls and browser submits via sendUserOperation with paymaster; (c) sequential approve then execute with the smart account paying USDC gas (reported to the user, not hidden).
- Frontend: React + Tailwind + Sonner, mobile-first. Screens: Sign in, Home, Send sheet (with confirm step), Earn vault list + detail with quote, Position + withdraw with quote/warnings, Activity. wagmi/ConnectKit remain installed but unused.
- Tests: Vitest; live Earn read check is opt-in (`LIVE_EARN=1`).

### Files to Create/Modify
1. `package.json` - add `@circle-fin/earn-kit`, `hono`, `@hono/node-server`, `vitest`, `jsdom`; add `test` and `start:server` scripts. Do not reinstall viem or modular-wallets-core.
2. `.env` - add `VITE_CLIENT_KEY=`, `VITE_CLIENT_URL=https://modular-sdk.circle.com/v1/rpc/w3s/buidl`, `CIRCLE_API_KEY=` (optional, server-only), `SESSION_SECRET=`.
3. `.gitignore` - ignore `.env*` and `server/data/`.
4. `vite.config.ts` - API plugin mounting Hono on `/api`; add `@circle-fin/earn-kit` to optimizeDeps.
5. `server/app.ts` - routes: POST /api/auth/register, /login, /logout; GET /api/me; GET /api/earn/vaults, /position, /quote/deposit, /quote/withdraw.
6. `server/index.ts` - standalone Bun entry.
7. `server/session.ts` - HMAC cookie sign/verify.
8. `server/store.ts` - JSON user store, atomic writes, configurable path.
9. `server/earn.ts` - server EarnKit wrapper: API key, filter USDC/Morpho/active, map vaults to UI shape, normalize errors.
10. `server/validate.ts` - phone/address/amount validation.
11. `src/lib/wallet.ts` - Circle clients, smart account, bundler client for Arc Testnet.
12. `src/lib/eip5792-shim.ts` - EIP-1193 shim exposing EIP-5792 methods with `paymaster: true`.
13. `src/lib/earn.ts` - browser Earn Kit deposit/withdraw/quotes via shim, no API key.
14. `src/lib/api.ts` - typed `/api` client.
15. `src/lib/usdc.ts` - balance read and send helpers.
16. `src/state/session.tsx` - session/wallet context and activity log.
17. `src/main.tsx` - add session provider; keep `installShareSync()`.
18. `src/App.tsx` - routing between Sign in and signed-in shell.
19. `src/components/SignIn.tsx` - phone field, create/sign-in with passkey, "unverified label" note.
20. `src/components/Home.tsx` - balance, address copy, faucet link, testnet banner.
21. `src/components/SendSheet.tsx` - validation, confirm step, pending/result with explorer link.
22. `src/components/Earn.tsx` - "Prototype / Testnet - not investment advice" banner, vault list by APY, detail + deposit with quote.
23. `src/components/Position.tsx` - balance, principal, yield, shares, APY; withdraw with quote and warnings.
24. `src/components/Activity.tsx` - recent operations with explorer links.
25. `src/components/ui/*` - shared Sheet, Button, Field, Badge, Skeleton.
26. `tests/*` - validate, session, store, api (mocked EarnKit, no API key leakage), earn-mapper, eip5792-shim, earn-flow, Earn component (label rendered, inactive vaults not depositable), live-earn (opt-in).
27. `README.md` - overview, Console checklist, env vars, run/test commands, architecture, limits, verification checklist.
28. `AGENTS.md` - update description, key files, stack.

### Build Sequence
1. Setup: read frontend design guidance, install packages, add `.env` entries and `.gitignore` rules, post Console checklist, wait for `VITE_CLIENT_KEY`.
2. Backend foundation: validate, session, store, auth routes + tests; mount via Vite plugin.
3. Spike (gate): prove Earn Kit batching through the 5792 shim yields one sponsored user operation (quote first; tiny testnet deposit only with user approval). If it fails, take fallback (a), (b), or (c) in that order.
4. Wallet core: passkey register/login, smart account, balance, gasless Send with confirm step; handle 155203/155505 and passkey errors.
5. Earn reads: server proxy + mapper, vault list UI, Position view.
6. Earn writes: browser deposit/withdraw via shim with quotes, loading/error states, refresh after confirmation.
7. UI polish: empty/loading states, testnet banners, activity, mobile layout.
8. Tests: write all listed tests; run typecheck, lint, test.
9. Docs: README and AGENTS.md.
10. Report: summary and verification checklist. No hosting/publishing without user approval.

### Done When
- [ ] Console setup done with exact preview hostname; passkey registration works in preview.
- [ ] Phone + passkey registration creates a Modular Wallet address; reload restores profile; sign-in re-prompts passkey.
- [ ] Home shows a single USDC balance (6-decimal ERC-20) on Arc Testnet; faucet link works.
- [ ] Send USDC succeeds via a sponsored user operation; sender's USDC drops by the amount only; explorer link resolves.
- [ ] Invalid addresses/amounts and amounts above balance are blocked before signing.
- [ ] Earn screen shows "Prototype / Testnet - not investment advice" and lists live Arc_Testnet vaults with APY, status, liquidity.
- [ ] Only `active` vaults can be deposited into.
- [ ] Deposit shows a quote, confirms with one passkey prompt for approve + deposit, and the position appears.
- [ ] Withdraw returns USDC to the wallet and the position updates.
- [ ] `CIRCLE_API_KEY` appears in no client bundle, response, or console output; only the public Modular Wallets client key is in the browser.
- [ ] `bun run test`, `typecheck`, and `lint` pass.
- [ ] README documents setup, env vars, architecture, limits, and verification checklist.

### What to verify after the build
- Gas Station policy active for Arc Testnet and deposit/withdraw sponsored, not just Send.
- Smart account funded with testnet USDC from https://faucet.circle.com (needed to send/deposit even with sponsored gas).
- Earn Kit is early-access: confirm vaults list and deposit/withdraw succeed on Arc_Testnet.
- Check vault liquidity and fee warnings before withdrawing.
- Phone number is an unverified label; do not treat it as identity.
- Passkeys are bound to the preview hostname; a new sandbox needs new Console setup.

## Ready to build?
