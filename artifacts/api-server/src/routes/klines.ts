import { Router } from "express";

const router = Router();

const INTERVAL_MAP: Record<string, string> = {
  "15m": "15m",
  "1H": "1h",
  "4H": "4h",
  "1D": "1d",
  "1W": "1w",
};

const LIMIT_MAP: Record<string, number> = {
  "15m": 80,
  "1H": 80,
  "4H": 80,
  "1D": 90,
  "1W": 52,
};

const MS_MAP: Record<string, number> = {
  "15m": 15 * 60 * 1000,
  "1H": 60 * 60 * 1000,
  "4H": 4 * 60 * 60 * 1000,
  "1D": 24 * 60 * 60 * 1000,
  "1W": 7 * 24 * 60 * 60 * 1000,
};

const BASE_PRICES: Record<string, number> = {
  BTC: 71000, ETH: 2300, BNB: 600, SOL: 170, XRP: 0.55, ADA: 0.45,
  DOGE: 0.15, AVAX: 35, TRX: 0.12, DOT: 7, MATIC: 0.55, LINK: 14,
  LTC: 80, ATOM: 8, UNI: 8, NEAR: 5, ARB: 0.9, OP: 2.5, APT: 8, SUI: 1.1, INJ: 18,
};

function generateRealisticCandles(baseSymbol: string, tf: string, limit: number): any[] {
  const base = BASE_PRICES[baseSymbol] ?? 100;
  const msPerCandle = MS_MAP[tf] ?? 3600000;
  const now = Date.now();
  const volatility = tf === "1W" ? 0.04 : tf === "1D" ? 0.025 : tf === "4H" ? 0.015 : tf === "1H" ? 0.008 : 0.004;

  const candles: any[] = [];
  let price = base * (0.7 + Math.random() * 0.6);

  for (let i = 0; i < limit; i++) {
    const t = now - (limit - i) * msPerCandle;
    const open = price;
    const bodyPct = (Math.random() - 0.48) * volatility;
    const close = open * (1 + bodyPct);
    const wickUp = Math.random() * volatility * 0.8;
    const wickDown = Math.random() * volatility * 0.8;
    const high = Math.max(open, close) * (1 + wickUp);
    const low = Math.min(open, close) * (1 - wickDown);
    const volume = base * (500 + Math.random() * 2000);

    candles.push({ t, o: +open.toFixed(8), h: +high.toFixed(8), l: +low.toFixed(8), c: +close.toFixed(8), v: +volume.toFixed(2) });
    price = close;
  }

  return candles;
}

router.get("/klines/:symbol", async (req, res) => {
  const baseSymbol = (req.params.symbol ?? "BTC").toUpperCase();
  const symbol = baseSymbol + "USDT";
  const tf = (req.query.interval as string) ?? "1H";
  const interval = INTERVAL_MAP[tf] ?? "1h";
  const limit = LIMIT_MAP[tf] ?? 80;

  try {
    const url = `https://api.binance.com/api/v3/klines?symbol=${symbol}&interval=${interval}&limit=${limit}`;
    const response = await fetch(url, {
      signal: AbortSignal.timeout(5000),
      headers: { "User-Agent": "Mozilla/5.0" },
    });
    if (!response.ok) throw new Error(`Binance ${response.status}`);
    const raw: any[][] = await response.json();

    const candles = raw.map((k) => ({
      t: k[0],
      o: parseFloat(k[1]),
      h: parseFloat(k[2]),
      l: parseFloat(k[3]),
      c: parseFloat(k[4]),
      v: parseFloat(k[5]),
    }));

    res.json({ symbol, interval: tf, candles, source: "binance" });
  } catch {
    const candles = generateRealisticCandles(baseSymbol, tf, limit);
    res.json({ symbol, interval: tf, candles, source: "simulated" });
  }
});

export default router;
