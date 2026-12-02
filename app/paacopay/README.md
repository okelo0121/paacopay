# paaco pay

A testnet payment app on Arc Testnet: create a wallet with a passkey, back it up with a 12-word recovery phrase, send USDC (with small network fees paid in USDC from your wallet), save USDC in Morpho-powered vaults, swap USDC and EURC, and bridge USDC/EURC across supported testnets.

Built with [Arc Studio](https://studio.arc.io)

## What you can do

- Create a wallet with a passkey. No phone number, email, password, seed phrase to memorize, or browser extension.
- Back up the wallet with a 12-word recovery phrase, and recover onto a new passkey if you lose the old one.
- See your USDC balance and send USDC to any address. The small network fee is paid in USDC from your wallet.
- Browse USDC vaults, deposit, track your position, and withdraw.
- Swap between USDC and EURC.
- Bridge USDC from Arc Testnet to any EVM testnet Circle supports (the list is read from Circle, so it stays current). EURC is offered only on routes Circle lists for it.
- Use it comfortably on a phone: a dedicated mobile layout with a bottom bar, plus light and dark themes (follows your phone, or choose in Settings).

The app is testnet only. Earn, swap and bridge are prototypes, not investment advice.

## Tech stack

- React 18, Vite, TypeScript, Tailwind CSS
- Circle Modular Wallets (passkey smart accounts; you pay the small network fee in USDC)
- Circle Earn Kit, App Kit (swap and bridge)
- Vitest for tests

There is no backend. Everything runs in the browser, and no account data is stored anywhere except your own browser (your wallet name, recent activity, and recovery status).

## Development

Prerequisites: Bun.

```bash
bun install
bun run dev        # start the app
bun run build      # production build
bun run test       # unit tests
bun run check      # lint and typecheck
```

### Environment variables

| Name | Purpose |
| --- | --- |
| `VITE_CLIENT_KEY` | Circle Modular Wallets client key (public by design). Required for passkeys. |
| `VITE_CLIENT_URL` | Optional. Circle Modular Wallets URL. Defaults to Circle's public endpoint. |
| `VITE_ARC_TESTNET_EURC_ADDRESS` | Optional. Overrides the built-in EURC token address on Arc Testnet. |

### Circle Console setup

1. In Circle Console (Testnet), create a Client Key and set its **Allowed Domain** to the hostname you serve the app from.
2. Under **Modular Wallets > Passkey**, set the **Domain Name** to the same hostname.
3. Network fees for transfers, Earn, swaps, and bridges are paid by the user in USDC. Both recovery backup (`registerRecoveryAddress`) and recovery execution (`executeRecovery`) use Circle Gas Station sponsorship, so keep a Gas Station policy active for Arc Testnet.

### Funding a wallet

Use https://faucet.circle.com to get testnet USDC (and EURC for swaps) for your wallet address.

## Recovery

Create your wallet, then follow "Back up your wallet". You write down 12 words once. The app never stores them. If you lose your passkey, choose "Recover wallet" on the sign-in screen, enter the phrase (and optionally your wallet address), and create a new passkey for the same wallet. If a device was stolen, open **Wallet security** (shield icon on desktop, or Settings → Passkeys & security on mobile) to revoke the compromised passkey onchain.

## Limits of this prototype

- Testnet only. Nothing here has had a security review.
- Balances, quotes and vault lists come from public Arc RPC endpoints and Circle's Earn service. Early-access services can change or be unavailable.
- Swaps depend on testnet liquidity and a third-party aggregator.
- Bridge sends USDC to an address you enter. Only use an address you control on the destination network.
- Recovery needs your wallet address and phrase together. Keep both offline.
