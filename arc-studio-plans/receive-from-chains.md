# Implementation Plan: Receive from other chains

## Summary
Receive sheet gets two tabs: Arc Testnet (default, QR + address + copy) and Other chains (NEW): bridge USDC/EURC from another testnet into the paaco pay wallet on Arc using an external injected wallet as a funding source and Circle forwarding for the Arc mint. Passkey-only sign-in is unchanged.

## Design
- Sheet title "Receive", X close, pill switch: Arc Testnet | Other chains (NEW chip).
- Arc tab: QR card with logo in the centre, address with bright first/last characters and muted middle, Arc-only warning, full-width Copy address, faucet and explorer links.
- Other chains tab: "Asset to deposit" picker (token x source network, logos and badges) connected to "Asset to receive: USDC Arc Testnet"; amount, Connect wallet, live fee estimate, Bridge to paaco pay, progress steps reused from Bridge.
- Light and dark themes.

## Limits
- Needs an injected wallet (browser extension or wallet in-app browser). On a phone without one, show an "open in your wallet's browser" message. WalletConnect is not used (needs a project id).
- Source-network gas is paid by the external wallet in that network's token.

## Files (app/paacopay)
1. package.json: add qrcode.react
2. src/components/ReceiveSheet.tsx, ReceiveQr.tsx, ReceiveFromChain.tsx
3. src/lib/injected.ts, src/lib/inbound.ts, address split helper
4. tests for splitting, tabs, inbound mapping, no-wallet message
5. README.md

## Build sequence
1. Gate (no funds): live estimates from Base Sepolia etc. to Arc Testnet with forwarding for USDC and EURC; hide unsupported routes; fall back to an instructions tab if none work.
2. Restyle Receive + QR + Arc tab.
3. Wallet connection + inbound bridge with fees and progress.
4. Asset picker with logos and unsupported-route messages.
5. Check, tests, build, push with approval.

## Done when
- Receive opens on Arc Testnet with scannable QR, copy button and Arc-only warning.
- Other chains tab shows picker, receive row and an honest no-wallet message.
- With a connected wallet a small inbound bridge lands at the paaco pay address with progress and result.
- No server, no stored keys, nothing signs without a tap.
- Checks and tests pass.
