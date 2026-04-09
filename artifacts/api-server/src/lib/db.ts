import { Pool } from "pg";

const pool = new Pool({ connectionString: process.env["DATABASE_URL"] });

export async function query<T = any>(sql: string, params?: any[]): Promise<T[]> {
  const client = await pool.connect();
  try {
    const result = await client.query(sql, params);
    return result.rows as T[];
  } finally {
    client.release();
  }
}

export async function queryOne<T = any>(sql: string, params?: any[]): Promise<T | null> {
  const rows = await query<T>(sql, params);
  return rows[0] ?? null;
}

const ALL_SUPPORTED_COINS = [
  "BTC","ETH","BNB","SOL","XRP","ADA","DOGE","AVAX","TRX","DOT",
  "MATIC","LINK","LTC","ATOM","UNI","NEAR","ARB","OP","APT","SUI",
  "INJ","USDT","USDC",
];

export async function initTradableCoins() {
  await query(`
    CREATE TABLE IF NOT EXISTS tradable_coins (
      coin VARCHAR(20) PRIMARY KEY,
      enabled BOOLEAN NOT NULL DEFAULT true,
      label VARCHAR(100),
      updated_at TIMESTAMPTZ DEFAULT NOW()
    )
  `);
  for (const coin of ALL_SUPPORTED_COINS) {
    await query(
      `INSERT INTO tradable_coins (coin, enabled, label)
       VALUES ($1, true, $1)
       ON CONFLICT (coin) DO NOTHING`,
      [coin]
    );
  }
}

export default pool;
