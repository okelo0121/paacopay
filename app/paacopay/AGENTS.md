# paaco pay

> Built with Arc Studio - money-powered apps in minutes

Project memory for future agents and humans.

## What This App Does

Testnet payment app on Arc Testnet. Passkey-only wallet (Circle Modular Wallets, no phone, no account server), 12-word recovery phrase, USDC sends (users pay the network fee in USDC; only the final recovery step is sponsored), Earn Kit vaults, swap (USDC/EURC) and bridge (USDC to Base Sepolia / Ethereum Sepolia). No custom contracts and nothing deployed.

## Tech Stack

- React 18, Vite, TypeScript, Tailwind, framer-motion, react-query. wagmi/ConnectKit are installed but unused.
- Wallet: Circle Modular Wallets (passkey smart account, ERC-4337 EntryPoint v0.7; user-paid USDC gas for Send/Earn/Swap/Bridge, `paymaster: true` for recovery setup & execution).
- Kits: Earn Kit (vaults), App Kit (swap, bridge), all keyless in the browser. No API key is used anywhere.
- No backend. Earn reads, RPC reads and kit calls run in the browser. Only the wallet address, name, activity and recovery status live in localStorage.

## Key Files

- `src/state/session.tsx`: passkey session (create, sign in, recover, unlock), recovery status.
- `src/lib/wallet.ts`: Circle clients, passkey register/login, credential-to-address mapping for recovered passkeys.
- `src/lib/recovery.ts`: 12-word phrase, quiz, register recovery address, recover wallet.
- `src/lib/rpc.ts`: fallback across public Arc Testnet RPC endpoints.
- `src/lib/earn-read.ts`: vault list, positions, quotes (keyless Earn Kit reads).
- `src/lib/earn.ts`, `swap.ts`, `bridge.ts`, `adapters.ts`, `eip5792-shim.ts`: batched operations (one passkey prompt, fee paid in USDC) through the passkey wallet.
- `src/components/*`: screens (Sidebar, SignIn, RecoverySetup, Earn, Home/Assets, SwapView, BridgeView, StatsPanel).

## Decisions

- Passkey-only. The wallet address comes from the passkey. A passkey added through recovery signs for the ORIGINAL address, remembered per credential in localStorage and (best effort) through Circle's address mapping. This path needs a real passkey test.
- Recovery adds a new passkey but does not remove the old one.
- Testnet only. Do not point this at mainnet without an independent review.
- The repo root is the marketing site. This app builds to `/app` through the root build script.

## Setup

See `README.md` and `docs/setup-guide.md`. `VITE_CLIENT_KEY` is required; the Circle Console Allowed Domain and Passkey Domain must match the hostname serving the app.

## Mobile and themes

- Under 1024px wide `App.tsx` renders `src/components/mobile/MobileApp.tsx` (home, Assets, Activity, Save, Swap, Bridge screens, bottom bar, settings and stats sheets). Desktop keeps the three-column layout.
- Colors are theme tokens (`bg-card`, `bg-surface`, `bg-field`, `text-ink`, `text-subtle`, ...) defined as CSS variables in `src/index.css` with a `.dark` override; `src/state/theme.tsx` handles System/Light/Dark. Do not add hard-coded light colors.
