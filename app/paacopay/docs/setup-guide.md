# Setup guide

paaco pay is a static web app. There is no server to host.

## 1. Circle Console (Testnet)

1. **Keys > Client Keys**: create a client key. Under the Web platform, set **Allowed Domain** to the hostname you serve the app from (for example `pay.paaco.xyz`).
2. **Wallets > Modular Wallets > Passkey**: set **Domain Name** to the same hostname.
3. Network fees for Send, Earn, Swap, and Bridge are paid by users in USDC. Both recovery backup (`registerRecoveryAddress`) and recovery execution (`executeRecovery`) use Circle Gas Station sponsorship, so keep a Gas Station policy active for Arc Testnet.

## 2. Environment variables

Set these where the app is built (locally in `.env`, or in your hosting provider's project settings):

- `VITE_CLIENT_KEY` (required)
- `VITE_ARC_TESTNET_EURC_ADDRESS` (optional override; EURC has a built-in default)
- `VITE_CLIENT_URL` (optional)

## 3. Hosting

Build with `bun run build` and serve the `dist/` folder from any static host. If your root build already assembles the app under `/app`, nothing else is needed.

## 4. Things you can delete

- Any Render API service that used to back the app.
- The `api.paaco.xyz` DNS record.
- The `/api` rewrite in the root `vercel.json`.

## 5. Test it

1. Create a wallet and back it up with the recovery phrase.
2. Get testnet USDC from https://faucet.circle.com.
3. Send, deposit, withdraw, swap and bridge 1 USDC.
4. Recover test: use "Recover wallet" with a second passkey to confirm the phrase works.
