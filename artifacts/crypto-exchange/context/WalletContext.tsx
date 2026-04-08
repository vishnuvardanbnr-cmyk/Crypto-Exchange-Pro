import AsyncStorage from "@react-native-async-storage/async-storage";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";

export interface CoinBalance {
  symbol: string;
  name: string;
  balance: number;
  usdValue: number;
  logo: string;
  change24h: number;
}

export interface Transaction {
  id: string;
  type: "buy" | "sell" | "swap" | "stake" | "unstake" | "earn" | "withdraw" | "deposit";
  symbol: string;
  amount: number;
  usdValue: number;
  timestamp: number;
  status: "completed" | "pending" | "failed";
}

export interface StakePosition {
  id: string;
  symbol: string;
  amount: number;
  apy: number;
  earnedRewards: number;
  startDate: number;
  type: "staking" | "liquid" | "earn";
  duration?: number;
  lockEnd?: number;
}

interface WalletState {
  cexBalances: CoinBalance[];
  dexBalances: CoinBalance[];
  transactions: Transaction[];
  stakePositions: StakePosition[];
  totalCexUsd: number;
  totalDexUsd: number;
  dexAddress: string;
  seedRevealed: boolean;
}

interface WalletContextType extends WalletState {
  buyCoin: (symbol: string, usdAmount: number) => void;
  sellCoin: (symbol: string, usdAmount: number) => void;
  swapCoins: (fromSymbol: string, toSymbol: string, amount: number) => boolean;
  stakeCoins: (symbol: string, amount: number, apy: number, type: StakePosition["type"], duration?: number) => boolean;
  unstakePosition: (id: string) => void;
  revealSeed: () => void;
  depositToDex: (symbol: string, amount: number) => void;
}

const COIN_PRICES: Record<string, number> = {
  BTC: 67420,
  ETH: 3541,
  BNB: 412,
  SOL: 182,
  ADA: 0.62,
  AVAX: 41.2,
  DOT: 9.8,
  MATIC: 1.12,
  LINK: 18.4,
  UNI: 11.2,
  USDT: 1.0,
  USDC: 1.0,
};

const COIN_NAMES: Record<string, string> = {
  BTC: "Bitcoin",
  ETH: "Ethereum",
  BNB: "BNB",
  SOL: "Solana",
  ADA: "Cardano",
  AVAX: "Avalanche",
  DOT: "Polkadot",
  MATIC: "Polygon",
  LINK: "Chainlink",
  UNI: "Uniswap",
  USDT: "Tether",
  USDC: "USD Coin",
};

const COIN_LOGOS: Record<string, string> = {
  BTC: "₿",
  ETH: "Ξ",
  BNB: "B",
  SOL: "◎",
  ADA: "₳",
  AVAX: "A",
  DOT: "●",
  MATIC: "M",
  LINK: "⬡",
  UNI: "🦄",
  USDT: "$",
  USDC: "$",
};

const INITIAL_CEX: CoinBalance[] = [
  { symbol: "USDT", name: "Tether", balance: 5000, usdValue: 5000, logo: "$", change24h: 0.01 },
  { symbol: "BTC", name: "Bitcoin", balance: 0.05, usdValue: 0.05 * 67420, logo: "₿", change24h: 2.4 },
  { symbol: "ETH", name: "Ethereum", balance: 0.8, usdValue: 0.8 * 3541, logo: "Ξ", change24h: 1.8 },
  { symbol: "BNB", name: "BNB", balance: 2, usdValue: 2 * 412, logo: "B", change24h: -0.6 },
  { symbol: "SOL", name: "Solana", balance: 5, usdValue: 5 * 182, logo: "◎", change24h: 5.2 },
];

function generateAddress() {
  const chars = "0123456789abcdef";
  let addr = "0x";
  for (let i = 0; i < 40; i++) addr += chars[Math.floor(Math.random() * 16)];
  return addr;
}

const WalletContext = createContext<WalletContextType>({} as WalletContextType);

export function WalletProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<WalletState>({
    cexBalances: INITIAL_CEX,
    dexBalances: [],
    transactions: [],
    stakePositions: [],
    totalCexUsd: INITIAL_CEX.reduce((s, c) => s + c.usdValue, 0),
    totalDexUsd: 0,
    dexAddress: generateAddress(),
    seedRevealed: false,
  });

  useEffect(() => {
    AsyncStorage.getItem("wallet_state").then((raw) => {
      if (raw) {
        try {
          const saved = JSON.parse(raw);
          setState(saved);
        } catch {}
      }
    });
  }, []);

  const save = useCallback((newState: WalletState) => {
    setState(newState);
    AsyncStorage.setItem("wallet_state", JSON.stringify(newState));
  }, []);

  const recalcTotals = (cex: CoinBalance[], dex: CoinBalance[]) => ({
    totalCexUsd: cex.reduce((s, c) => s + c.usdValue, 0),
    totalDexUsd: dex.reduce((s, c) => s + c.usdValue, 0),
  });

  const buyCoin = useCallback((symbol: string, usdAmount: number) => {
    setState((prev) => {
      const price = COIN_PRICES[symbol] ?? 1;
      const coinAmount = usdAmount / price;
      const usdtIdx = prev.cexBalances.findIndex((c) => c.symbol === "USDT");
      if (usdtIdx < 0 || prev.cexBalances[usdtIdx].balance < usdAmount) return prev;
      const newCex = [...prev.cexBalances];
      newCex[usdtIdx] = { ...newCex[usdtIdx], balance: newCex[usdtIdx].balance - usdAmount, usdValue: newCex[usdtIdx].balance - usdAmount };
      const coinIdx = newCex.findIndex((c) => c.symbol === symbol);
      if (coinIdx >= 0) {
        newCex[coinIdx] = { ...newCex[coinIdx], balance: newCex[coinIdx].balance + coinAmount, usdValue: (newCex[coinIdx].balance + coinAmount) * price };
      } else {
        newCex.push({ symbol, name: COIN_NAMES[symbol] ?? symbol, balance: coinAmount, usdValue: usdAmount, logo: COIN_LOGOS[symbol] ?? symbol[0], change24h: 0 });
      }
      const tx: Transaction = { id: Date.now().toString(), type: "buy", symbol, amount: coinAmount, usdValue: usdAmount, timestamp: Date.now(), status: "completed" };
      const newState = { ...prev, cexBalances: newCex, transactions: [tx, ...prev.transactions], ...recalcTotals(newCex, prev.dexBalances) };
      AsyncStorage.setItem("wallet_state", JSON.stringify(newState));
      return newState;
    });
  }, []);

  const sellCoin = useCallback((symbol: string, usdAmount: number) => {
    setState((prev) => {
      const price = COIN_PRICES[symbol] ?? 1;
      const coinAmount = usdAmount / price;
      const coinIdx = prev.cexBalances.findIndex((c) => c.symbol === symbol);
      if (coinIdx < 0 || prev.cexBalances[coinIdx].balance < coinAmount) return prev;
      const newCex = [...prev.cexBalances];
      newCex[coinIdx] = { ...newCex[coinIdx], balance: newCex[coinIdx].balance - coinAmount, usdValue: (newCex[coinIdx].balance - coinAmount) * price };
      const usdtIdx = newCex.findIndex((c) => c.symbol === "USDT");
      if (usdtIdx >= 0) {
        newCex[usdtIdx] = { ...newCex[usdtIdx], balance: newCex[usdtIdx].balance + usdAmount, usdValue: newCex[usdtIdx].balance + usdAmount };
      }
      const tx: Transaction = { id: Date.now().toString(), type: "sell", symbol, amount: coinAmount, usdValue: usdAmount, timestamp: Date.now(), status: "completed" };
      const newState = { ...prev, cexBalances: newCex, transactions: [tx, ...prev.transactions], ...recalcTotals(newCex, prev.dexBalances) };
      AsyncStorage.setItem("wallet_state", JSON.stringify(newState));
      return newState;
    });
  }, []);

  const swapCoins = useCallback((fromSymbol: string, toSymbol: string, amount: number): boolean => {
    let success = false;
    setState((prev) => {
      const fromPrice = COIN_PRICES[fromSymbol] ?? 1;
      const toPrice = COIN_PRICES[toSymbol] ?? 1;
      const fromIdx = prev.cexBalances.findIndex((c) => c.symbol === fromSymbol);
      if (fromIdx < 0 || prev.cexBalances[fromIdx].balance < amount) return prev;
      const usdValue = amount * fromPrice;
      const toAmount = usdValue / toPrice;
      const newCex = [...prev.cexBalances];
      newCex[fromIdx] = { ...newCex[fromIdx], balance: newCex[fromIdx].balance - amount, usdValue: (newCex[fromIdx].balance - amount) * fromPrice };
      const toIdx = newCex.findIndex((c) => c.symbol === toSymbol);
      if (toIdx >= 0) {
        newCex[toIdx] = { ...newCex[toIdx], balance: newCex[toIdx].balance + toAmount, usdValue: (newCex[toIdx].balance + toAmount) * toPrice };
      } else {
        newCex.push({ symbol: toSymbol, name: COIN_NAMES[toSymbol] ?? toSymbol, balance: toAmount, usdValue, logo: COIN_LOGOS[toSymbol] ?? toSymbol[0], change24h: 0 });
      }
      const tx: Transaction = { id: Date.now().toString(), type: "swap", symbol: `${fromSymbol}→${toSymbol}`, amount, usdValue, timestamp: Date.now(), status: "completed" };
      const newState = { ...prev, cexBalances: newCex, transactions: [tx, ...prev.transactions], ...recalcTotals(newCex, prev.dexBalances) };
      AsyncStorage.setItem("wallet_state", JSON.stringify(newState));
      success = true;
      return newState;
    });
    return success;
  }, []);

  const stakeCoins = useCallback((symbol: string, amount: number, apy: number, type: StakePosition["type"], duration?: number): boolean => {
    let success = false;
    setState((prev) => {
      const price = COIN_PRICES[symbol] ?? 1;
      const coinIdx = prev.cexBalances.findIndex((c) => c.symbol === symbol);
      if (coinIdx < 0 || prev.cexBalances[coinIdx].balance < amount) return prev;
      const newCex = [...prev.cexBalances];
      newCex[coinIdx] = { ...newCex[coinIdx], balance: newCex[coinIdx].balance - amount, usdValue: (newCex[coinIdx].balance - amount) * price };
      const pos: StakePosition = {
        id: Date.now().toString(),
        symbol, amount, apy, earnedRewards: 0,
        startDate: Date.now(), type,
        duration,
        lockEnd: duration ? Date.now() + duration * 24 * 60 * 60 * 1000 : undefined,
      };
      const tx: Transaction = { id: Date.now().toString() + "t", type: "stake", symbol, amount, usdValue: amount * price, timestamp: Date.now(), status: "completed" };
      const newState = { ...prev, cexBalances: newCex, stakePositions: [...prev.stakePositions, pos], transactions: [tx, ...prev.transactions], ...recalcTotals(newCex, prev.dexBalances) };
      AsyncStorage.setItem("wallet_state", JSON.stringify(newState));
      success = true;
      return newState;
    });
    return success;
  }, []);

  const unstakePosition = useCallback((id: string) => {
    setState((prev) => {
      const pos = prev.stakePositions.find((p) => p.id === id);
      if (!pos) return prev;
      const price = COIN_PRICES[pos.symbol] ?? 1;
      const returnAmount = pos.amount + pos.earnedRewards;
      const newCex = [...prev.cexBalances];
      const coinIdx = newCex.findIndex((c) => c.symbol === pos.symbol);
      if (coinIdx >= 0) {
        newCex[coinIdx] = { ...newCex[coinIdx], balance: newCex[coinIdx].balance + returnAmount, usdValue: (newCex[coinIdx].balance + returnAmount) * price };
      } else {
        newCex.push({ symbol: pos.symbol, name: COIN_NAMES[pos.symbol] ?? pos.symbol, balance: returnAmount, usdValue: returnAmount * price, logo: COIN_LOGOS[pos.symbol] ?? pos.symbol[0], change24h: 0 });
      }
      const tx: Transaction = { id: Date.now().toString(), type: "unstake", symbol: pos.symbol, amount: returnAmount, usdValue: returnAmount * price, timestamp: Date.now(), status: "completed" };
      const newState = { ...prev, cexBalances: newCex, stakePositions: prev.stakePositions.filter((p) => p.id !== id), transactions: [tx, ...prev.transactions], ...recalcTotals(newCex, prev.dexBalances) };
      AsyncStorage.setItem("wallet_state", JSON.stringify(newState));
      return newState;
    });
  }, []);

  const revealSeed = useCallback(() => {
    setState((prev) => ({ ...prev, seedRevealed: true }));
  }, []);

  const depositToDex = useCallback((symbol: string, amount: number) => {
    setState((prev) => {
      const price = COIN_PRICES[symbol] ?? 1;
      const cexIdx = prev.cexBalances.findIndex((c) => c.symbol === symbol);
      if (cexIdx < 0 || prev.cexBalances[cexIdx].balance < amount) return prev;
      const newCex = [...prev.cexBalances];
      newCex[cexIdx] = { ...newCex[cexIdx], balance: newCex[cexIdx].balance - amount, usdValue: (newCex[cexIdx].balance - amount) * price };
      const newDex = [...prev.dexBalances];
      const dexIdx = newDex.findIndex((c) => c.symbol === symbol);
      if (dexIdx >= 0) {
        newDex[dexIdx] = { ...newDex[dexIdx], balance: newDex[dexIdx].balance + amount, usdValue: (newDex[dexIdx].balance + amount) * price };
      } else {
        newDex.push({ symbol, name: COIN_NAMES[symbol] ?? symbol, balance: amount, usdValue: amount * price, logo: COIN_LOGOS[symbol] ?? symbol[0], change24h: 0 });
      }
      const newState = { ...prev, cexBalances: newCex, dexBalances: newDex, ...recalcTotals(newCex, newDex) };
      AsyncStorage.setItem("wallet_state", JSON.stringify(newState));
      return newState;
    });
  }, []);

  return (
    <WalletContext.Provider value={{ ...state, buyCoin, sellCoin, swapCoins, stakeCoins, unstakePosition, revealSeed, depositToDex }}>
      {children}
    </WalletContext.Provider>
  );
}

export function useWallet() {
  return useContext(WalletContext);
}

export { COIN_PRICES, COIN_NAMES, COIN_LOGOS };
