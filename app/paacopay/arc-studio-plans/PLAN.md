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

## Redesign: paaco pay three-column UI

### Summary
Restyle signed-in and signed-out screens into a three-column dashboard (sidebar, center card, right stats panel) with a custom "paaco pay" SVG wordmark and a bold red accent. Copy layout and feel only, not the reference's logo or mascot. Right panel is APY / Earned / Forecast tabs only (live data).

### Architecture
- Layout: lg three columns (page bg #f3f3f3, white 28px-rounded center and right cards, unframed left column); single stacked column on mobile.
- Style: Space Grotesk bold uppercase headlines, DM Sans body, red #ff3b3b accent, black pill buttons, green only for APY chips. Light mode only.
- Sidebar (signed in): wordmark; Total balance (wallet USDC + vault savings, big whole dollars with grey cents, hide eye); Send / Receive / Get test USDC; nav Save (red tile, best live APY chip, savings), Assets (black tile, wallet USDC), Activity (clock); bottom address chip with copy and sign-out. Signed out: wordmark, Save item, collapsible Help & Resources (faucet, explorer, Earn docs).
- Center: signed out = "MAKE YOUR MONEY WORK SMARTER", phone field, create/sign-in with passkey, red coin-stack illustration. Signed in: Save view (keeps "Prototype / Testnet - not investment advice" note first; empty state "MAKE YOUR FIRST DEPOSIT TO GET STARTED" + Deposit; position cards; live vault list), Assets view, Activity. Unlock button in header when passkey is not unlocked.
- Right panel: tabs APY (best APY big + per-vault bars), Earned (total yield, per-vault deposited/earned), Forecast (1m/6m/1y estimate from savings and current APY; uses 100 USDC when no savings, labeled; estimate, not investment advice). Signed out: prompt to sign in. No invented numbers.
- Wiring: App shell owns Deposit/Withdraw/Send/Receive sheet state; existing transaction logic unchanged.

### Files to Create/Modify
1. `src/index.css` - tokens, page bg, headline class, surfaces.
2. `index.html`, `public/favicon.svg` - title and red coin favicon.
3. `src/components/Logo.tsx` - wordmark and mark SVG.
4. `src/components/ui/primitives.tsx` - pill buttons, white sheets, neutral banners.
5. `src/hooks/useEarnData.ts` - shared vault/position queries, savings totals, weighted APY.
6. `src/lib/money-format.ts` - big-dollar split and decimal trimming.
7. `src/components/Sidebar.tsx` - signed-in/out sidebars, nav items.
8. `src/components/SignIn.tsx` - landing hero and form.
9. `src/components/Earn.tsx` - Save view; keep disclaimer and EARN_DISCLAIMER export.
10. `src/components/Home.tsx` - Assets view.
11. `src/components/Activity.tsx` - list restyled.
12. `src/components/StatsPanel.tsx` - APY/Earned/Forecast tabs.
13. `src/components/ReceiveSheet.tsx` - address, copy, faucet, explorer link.
14. `src/App.tsx` - three-column shell, view switching, sheet wiring.
15. `tests/Earn.test.tsx` plus new tests for savings totals, forecast math and stats tabs.
16. `README.md` - note on layout.

### Build Sequence
1. Tokens, logo, favicon, primitive restyle.
2. Shared hooks and formatting helpers.
3. Sidebar and three-column shell with sheet wiring.
4. Landing, Save, Assets, Receive views.
5. Stats panel and tab logic.
6. Update tests; run check and tests.
7. Verify mobile and desktop layouts in the preview.
8. Rebuild and redeploy to Vercel; push to GitHub if approved.

### Done When
- [ ] Desktop three columns; mobile stacks with no horizontal scroll.
- [ ] "paaco pay" wordmark in header and favicon.
- [ ] Sidebar shows real total balance, best live APY chip, working Send, Receive, Get test USDC.
- [ ] Save view keeps the Prototype / Testnet note and shows the empty state with no deposits.
- [ ] Deposit, withdraw and send behave as before.
- [ ] APY, Earned, Forecast tabs show live numbers; Forecast labeled an estimate.
- [ ] Typecheck, lint, tests pass; https://pay.paaco.xyz shows the new design after redeploy.

## Swap and Bridge

### Summary
Add Swap and Bridge to the sidebar action row, each opening a screen in the center card. Both use Circle App Kit (1.23.1 already installed) with the existing passkey wallet and EIP-5792 provider so each action is one sponsored user operation.

### Findings
- Swap and CCTP bridge providers use the same atomic-batch check as Earn Kit, so the existing provider should batch approve + execute.
- Swap on Arc Testnet supports only USDC, EURC, cirBTC; USDC to native is rejected (same asset). Default permit allowance replaced with approve.
- Bridge: USDC from Arc_Testnet to Base_Sepolia / Ethereum_Sepolia with `to: { recipientAddress, chain, useForwarder: true }` (Circle mints; no destination wallet or gas). Forwarding fee comes from the estimate.

### Architecture
- Swap screen: You swap / You receive, token pickers limited to supported tokens, flip, Max, live estimate (rate, slippage default 1%, fees), aggregator terms note, Swap enabled only after an estimate, result with explorer link.
- Bridge screen: USDC on Arc Testnet to USDC on chosen destination, recipient address, Fast/Standard, estimate before Bridge, step progress from kit events, retry that resumes a failed transfer.
- Validation of addresses/amounts/balance; testnet only; keyless in browser; no new server routes.

### Files to Create/Modify
1. `src/lib/swap.ts`, `src/lib/bridge.ts` - estimate/execute helpers via App Kit with the passkey adapter.
2. `src/lib/wallet.ts` - shared adapter creation.
3. `src/components/SwapView.tsx`, `src/components/BridgeView.tsx`, `src/components/ui/TokenPicker.tsx`.
4. `src/components/Sidebar.tsx`, `src/App.tsx` - actions and views.
5. `src/state/session.tsx`, `src/components/Activity.tsx` - swapped/bridged activity kinds.
6. `tests/swap.test.ts`, `tests/bridge.test.ts`.
7. `README.md` - section on Swap and Bridge and limits.

### Build Sequence
1. Spike without funds: live swap and bridge estimates, fake-bundler batching check, testnet liquidity check; if no swap route on Arc Testnet, keep Bridge only and report.
2. Shared adapter helper and libraries with tests.
3. Token picker, Swap and Bridge screens.
4. Sidebar buttons, activity entries, view wiring.
5. Check and tests.
6. Rebuild, redeploy to pay.paaco.xyz, push to GitHub with approval.

### Done When
- [ ] Swap and Bridge open working screens on desktop and mobile.
- [ ] Swap only allows supported pairs; identical tokens blocked.
- [ ] Bridge shows live estimate with forwarding fee and amount received.
- [ ] One passkey prompt and sponsored gas per action, or exact fallback reported.
- [ ] Bridge shows step progress and can resume a failed transfer.
- [ ] No API key in the browser; checks and tests pass.

## Ready to build?
