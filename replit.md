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
- AsyncStorage persistence key: `wallet_state_v2`
- DEX wallet flow: seed phrase generation → verification → activation
- CEX wallet with 15 initial coin balances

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
