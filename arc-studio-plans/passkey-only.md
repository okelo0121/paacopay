## Implementation Plan: Passkey-only paaco pay, no Render if the check passes

### Summary
Remove the phone number and the account server. The wallet comes from the Circle passkey alone, and the user gets a 12-word recovery phrase. Vault reads and RPC reads go straight from the browser. Render is deleted only if the browser can read Earn data directly. Otherwise one tiny stateless Earn proxy stays and nothing else.

### Architecture
- Work location: the payment app now lives in app/paacopay/. The repo root is the marketing site and is not touched.
- Wallet: Circle Modular Wallets.
  - Create: "Create wallet" with an optional display name, defaulting to a random label (paaco-xxxxxx) because Circle rejects duplicate names.
  - Sign in: Circle login mode. The address is derived from the passkey.
  - One passkey tap after each reload. The last address is cached locally only to show the balance before sign-in.
- Recovery (12-word BIP-39 phrase): one sponsored transaction right after create registers the recovery address (also deploys the wallet). The phrase is shown once, with a 3-word quiz. A "Recovery not set up" banner stays until done. Nothing about the phrase goes to a server. Recover screen: enter phrase, create a new passkey, add it to the same wallet. The old passkey is not removed; the screen explains how if a device was stolen.
- Earn reads (vaults, positions, quotes): browser Earn Kit, keyless.
- RPC: viem fallback across Circle's public endpoint plus Blockdaemon, dRPC and QuickNode public testnet endpoints. Replaces the relay.
- Hosting: static files on Vercel.

### Decision gate (first step, no funds)
1. Earn service accepts vault, position and quote reads with the site origin.
2. The four public RPC endpoints answer on Arc Testnet.
3. Browser-side Earn reads match the server results already seen.
If 1 or 2 fails, keep one stateless Earn-reads proxy and delete the rest of Render.

### Files to Create/Modify (under app/paacopay/)
1. src/lib/earn-read.ts: browser Earn reads with the existing mapper.
2. src/lib/rpc.ts: fallback transport for the read client and the Earn, swap and bridge adapters.
3. src/lib/recovery.ts: phrase generation, recovery-address setup, recovery.
4. src/components/CreateWallet.tsx and SignIn.tsx: replace the phone form.
5. src/components/RecoverySetup.tsx and RecoverWallet.tsx: 12-word flow, quiz, recover screen.
6. src/state/session.tsx: passkey-only session, no /api calls.
7. src/App.tsx and Sidebar.tsx: recovery banner, address display without masked phone.
8. Delete: server/*, auth/session/phone code in src/lib/api.ts, the API plugin in vite.config.ts.
9. package.json: remove hono and server scripts; add a BIP-39 library if not installed.
10. tests/: remove server and phone tests; add recovery, RPC fallback, earn-read tests.
11. README.md, docs/setup-guide.md, AGENTS.md: passkey-only setup and which Render/Vercel settings to delete.

### Build Sequence
1. Run the decision gate and report before continuing.
2. RPC fallback and browser Earn reads; confirm Earn, Swap and Bridge still work.
3. Passkey-only sign-in and create with random label.
4. Recovery setup and Recover screen.
5. Delete server and phone code; update tests and docs.
6. Typecheck, lint, tests; build and redeploy to Vercel.
7. After the user's test, delete the Render service and the api.paaco.xyz DNS record.

### Done When
- [ ] No phone field, no /api calls from the browser, no server in the repo (or only the stateless Earn proxy if the gate failed).
- [ ] Create wallet, sign in, send, deposit, withdraw, swap and bridge work.
- [ ] Recovery works end to end on testnet (set up, then recover onto a new passkey).
- [ ] Balances load if Circle's RPC endpoint is blocked.
- [ ] Checks and tests pass; the app is static on Vercel.

## Ready to build?
