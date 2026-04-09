# Workspace

## Overview

pnpm workspace monorepo using TypeScript. Each package manages its own dependencies.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/api-server run dev` — run API server locally

See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details.

## Artifacts

### CryptoX Exchange (`artifacts/crypto-exchange`)
- Expo/React Native mobile app with 5 tabs: Markets, Trade, Swap, Earn, Wallet
- Professional dark-theme Binance-style UI
- DEX wallet flow: seed phrase generation → verification → activation
- CEX wallet: real custodial system backed by PostgreSQL

#### Real Custodial Wallet System
- `context/UserWalletContext.tsx` — fetches real DB balances, deposit address, networks, submit deposit/withdrawal
- **DB tables**: `user_balances`, `admin_deposit_addresses`, `deposit_requests`, `withdrawal_requests`
- **API routes**: `GET /api/wallet/balances`, `GET /api/wallet/deposit-address/:coin`, `GET /api/wallet/deposit-networks/:coin`, `POST /api/wallet/deposit-request`, `POST /api/wallet/withdraw`
- CEX Wallet tab shows real balances from DB, sorted by USD value descending
- Deposit modal: coin → network → admin address with copy button (multi-step)
- Withdraw modal: uses real `submitWithdrawal`, deducts from locked balance
- Auth: `x-user-id` header (user's ID from AsyncStorage)

#### Admin Panel (`app/admin.tsx`)
- Accessible via Settings → Admin Panel
- Key-gated (`cryptox-admin-2024`)
- **Credit User Balance**: credit any coin to any user ID immediately
- **Deposit Addresses**: list + add admin wallet addresses per coin/network (upsert)
- **Deposit Requests**: view all user deposit submissions
- **Withdrawal Requests**: view + approve (moves to `approved` status, deducts locked balance)
- Admin API: `POST /api/admin/credit`, `GET|POST /api/admin/deposit-addresses`, `GET /api/admin/deposits`, `GET /api/admin/withdrawals`, `POST /api/admin/withdrawals/:id/approve`
- Admin key: `cryptox-admin-2024` (header: `X-Admin-Key`)

#### Auth System (`context/AuthContext.tsx`, `app/auth.tsx`)
- Single auth page: shows login or register based on user state toggle
- Multiple methods: Email/Password, Google, Apple (iOS), Phone+OTP
- Accounts can link/unlink multiple auth methods from Settings
- Persisted in AsyncStorage (`cryptox_user_v1`, `cryptox_users_db_v1`)

#### Notifications (`context/NotificationsContext.tsx`, `app/(tabs)/notifications.tsx`)
- Full notification history with date grouping
- Types: trade, price, staking, system, security, promo
- Filter by type, mark all read, delete, clear all
- Unread badge on bell icon in Markets and Wallet headers
- Persisted in AsyncStorage (`cryptox_notifications_v1`)

#### Support (Live WebSocket Chat)
- `app/support.tsx` — create tickets, live chat, view ticket history
- `artifacts/api-server/src/lib/supportSocket.ts` — WebSocket at `/api/ws/support`
- `artifacts/api-server/src/routes/support.ts` — REST: create/list/update tickets
- Real-time typing indicators, message delivery, status changes
- Admin can join tickets via `?adminKey=cryptox-admin-2024`

#### Settings (`app/settings.tsx`)
- Profile: edit display name, view join date
- Notifications: push/price alert toggles
- Security: 2FA toggle, change password, login history
- Linked Accounts: link/unlink email, Google, Apple, Phone
- Preferences: currency picker (10 currencies), language picker (8 languages)
- Admin Panel link (gated by admin key)
- Sign out with confirmation

#### Terms & Conditions (`app/terms.tsx`)
- 15 expandable sections covering all legal topics
- Links to support from footer

### API Server (`artifacts/api-server`)
- Express 5 server at `/api` path (port 8080)
- **Live price WebSocket** at `/api/ws/prices` — broadcasts live ticker data to connected clients
- **REST price endpoint** at `/api/prices` — returns latest ticker snapshot for polling

## Live Price Architecture

Binance WebSocket (`wss://stream.binance.com`) is geo-blocked (HTTP 451) from Replit.
Solution: server-side price proxy using two sources:

1. **CryptoCompare** (`min-api.cryptocompare.com/data/pricemultifull`) — every 10s
   - Full market data: price, 24h change%, 24h high/low, volume
   - No API key required, generous free tier
2. **Coinbase** (`api.coinbase.com/v2/exchange-rates`) — every 5s
   - Fast price updates between CryptoCompare cycles
   - Single request returns all coin rates

### Client Connection (`context/LivePriceContext.tsx`)
1. Connects WebSocket to `wss://${EXPO_PUBLIC_DOMAIN}/api/ws/prices`
2. Falls back to REST polling `https://${EXPO_PUBLIC_DOMAIN}/api/prices` every 3s if WebSocket unavailable
3. Shows green "● Live" badge when connected, "Connecting..." when not

### Tracked Coins (21)
BTC, ETH, BNB, SOL, XRP, ADA, DOGE, AVAX, TRX, DOT, MATIC, LINK, LTC, ATOM, UNI, NEAR, ARB, OP, APT, SUI, INJ
