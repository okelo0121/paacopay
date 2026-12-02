## Implementation Plan: More bridge destinations and EURC

### Summary
Let people bridge USDC and EURC from Arc Testnet to every EVM testnet Circle supports for the route, instead of only Base Sepolia and Ethereum Sepolia. The destination list comes from the kit itself.

### What was learned
- USDC goes over CCTP with Circle's forwarding service minting on the destination (as today).
- EURC goes over CCTPx. Circle's registry decides which chain pairs work; unlisted pairs fail with INPUT_UNSUPPORTED_ROUTE. Docs say EURC is on "eligible testnet routes", so routes must be verified first.
- CCTPx fee is paid in the source chain's native token. On Arc that is USDC, paid by the wallet on top of the network fee.
- Solana only supports USDC over CCTP; out of scope.
- Docs warn a Fast USDC bridge on Arc Testnet can revert for small amounts ("Max fee must be less than amount"); add a clear message and steer small amounts to Standard.

### Architecture
- Destination list read from the kit at runtime (EVM, testnet, forwarding supported), cached; fallback to Base Sepolia and Ethereum Sepolia.
- Token picker USDC / EURC on the send side with real logos; EURC offered per destination only if the route estimate succeeds, else "EURC isn't available to this network".
- Recipient: plain EVM address with the existing warning.
- Network logos from the icon pack where available, colored initial otherwise. Explorer links from kit chain data.
- Max: USDC keeps the 0.10 USDC fee reserve; EURC Max is the full EURC balance.
- Swap unchanged (USDC and EURC); cirBTC excluded (different decimals).

### Files to Create/Modify (under app/paacopay/)
1. src/lib/bridge.ts: token support, destinations from the kit, route check, unsupported-route and small-Fast messages.
2. src/lib/chains.ts: names, logo mapping, explorer URLs from kit chain data.
3. src/components/BridgeView.tsx: token picker, dynamic destinations, route messages, EURC balance and Max.
4. src/components/ui/AssetIcon.tsx: extra network logos.
5. tests/bridge.test.ts, tests/chains.test.ts.
6. README.md: supported routes.

### Build Sequence
1. Spike (no funds): list supported testnet chains from the kit; run live EURC estimates from Arc Testnet to each candidate; record working routes. If none, ship extra USDC destinations only and report.
2. Destination list and chain helpers with tests.
3. Token picker, EURC estimate and bridge flow.
4. Logos, messages, Max handling.
5. Check, tests, build; push after approval.

### Done When
- [ ] Destination list shows every supported EVM testnet, with a safe fallback.
- [ ] USDC bridging works to any destination with a live fee estimate.
- [ ] EURC appears only where the route exists; unsupported routes show a plain message.
- [ ] Small Fast bridges show a helpful warning.
- [ ] Checks and tests pass.

## Ready to build?
