## Implementation Plan: paaco pay mobile app redesign

### Summary
Rebuild the phone experience (screens under 1024px) to match the reference: a dark, card-based home screen with a bottom bar and full-screen pages for Assets, Activity and Save. All content and the logo are paaco pay's own; nothing from the reference's mascot or branding is copied.

### Design
- Dark theme driven by the phone's setting, with Light/Dark/System in Settings. Also applies to desktop.
- Colors: near-black page, lighter cards, red #ff3b3b accent, green APY chips, white pill buttons on dark.
- Home (top to bottom): header (logo-mark avatar, short address with copy, settings gear); Total balance with hide eye; round buttons Send, Receive, Swap, Bridge; status card "Make your first deposit to get started" (becomes a savings summary once there is a position); Assets row; two cards for the best two vaults by live APY ("+ Start earning" or balance, "Average APY" chip); bottom bar Save / Home logo pill / Activity.
- Full-screen pages with back arrow: Assets (Balance header, "You have no assets yet", Receive), Activity ("No activity yet"), Save (APY chip, stats icon, help icon, empty state "MAKE YOUR FIRST DEPOSIT TO GET STARTED" with Deposit), Swap, Bridge.
- Stats bottom sheet: APY / Earned / Forecast tabs with Close. No invented APY history chart (no history data from Earn Kit); show current APY large and a bar per vault.
- Settings sheet: theme, recovery setup, copy address, test USDC, explorer, sign out. Reference's invite and "Coming soon" items are left out.
- Mobile polish: safe-area padding, 100dvh layouts, 44px targets, no hover-only controls, dark landing page.
- Desktop stays three columns with dark mode added.

### Files to Create/Modify (under app/paacopay/)
1. src/index.css, tailwind.config.js: light/dark tokens, safe-area helpers.
2. src/state/theme.tsx: Light/Dark/System with local storage.
3. Existing components (primitives, Logo, SignIn, Sidebar, StatsPanel, Earn, Home, Activity, Send/Deposit/Withdraw/Receive sheets, SwapView, BridgeView, RecoverySetup): replace hard-coded light colors with tokens.
4. src/components/mobile/MobileApp.tsx, MobileHome.tsx, VaultCard.tsx, BottomBar.tsx, MobileHeader.tsx, StatsSheet.tsx, SettingsSheet.tsx.
5. src/App.tsx: mobile shell under 1024px, existing shell above.
6. tests/: theme, mobile navigation, vault cards, settings sheet.

### Build Sequence
1. Tokens and color migration; desktop check in both themes.
2. Mobile shell, header, bottom bar, home with real data.
3. Assets, Activity, Save pages.
4. Stats and settings sheets.
5. Restyle Swap, Bridge, sheets and landing for small screens.
6. Typecheck, lint, tests, build.
7. Push to main after approval so the user's Vercel build deploys it.

### Done When
- [ ] Phone-width home matches the reference structure with paaco pay content and logo.
- [ ] Dark and light themes both look right; System follows the phone.
- [ ] Bottom bar switches Home, Save, Activity; back arrow works on every page.
- [ ] Send, Receive, Swap, Bridge reachable from home and fit without sideways scrolling.
- [ ] Balances, vault APYs and positions are live data, nothing invented.
- [ ] Checks and tests pass.

## Ready to build?
