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

export async function initP2P() {
  await query(`
    CREATE TABLE IF NOT EXISTS p2p_ads (
      id SERIAL PRIMARY KEY,
      user_id VARCHAR(255) NOT NULL,
      type VARCHAR(10) NOT NULL CHECK (type IN ('buy','sell')),
      coin VARCHAR(20) NOT NULL,
      fiat_currency VARCHAR(10) NOT NULL DEFAULT 'USD',
      price DECIMAL(20,8) NOT NULL,
      min_amount DECIMAL(20,8) NOT NULL,
      max_amount DECIMAL(20,8) NOT NULL,
      available_amount DECIMAL(20,8) NOT NULL DEFAULT 0,
      payment_methods TEXT[] NOT NULL DEFAULT '{}',
      terms TEXT,
      status VARCHAR(20) NOT NULL DEFAULT 'active'
        CHECK (status IN ('active','paused','deleted','admin_paused')),
      created_at TIMESTAMPTZ DEFAULT NOW(),
      updated_at TIMESTAMPTZ DEFAULT NOW()
    )
  `);
  await query(`
    CREATE TABLE IF NOT EXISTS p2p_orders (
      id SERIAL PRIMARY KEY,
      ad_id INTEGER REFERENCES p2p_ads(id),
      buyer_id VARCHAR(255) NOT NULL,
      seller_id VARCHAR(255) NOT NULL,
      coin VARCHAR(20) NOT NULL,
      crypto_amount DECIMAL(20,8) NOT NULL,
      fiat_amount DECIMAL(20,8) NOT NULL,
      price DECIMAL(20,8) NOT NULL,
      payment_method VARCHAR(100) NOT NULL,
      status VARCHAR(20) NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending','paid','released','cancelled','disputed','resolved')),
      dispute_reason TEXT,
      admin_note TEXT,
      created_at TIMESTAMPTZ DEFAULT NOW(),
      updated_at TIMESTAMPTZ DEFAULT NOW()
    )
  `);
  await query(`
    CREATE TABLE IF NOT EXISTS p2p_messages (
      id SERIAL PRIMARY KEY,
      order_id INTEGER REFERENCES p2p_orders(id),
      sender_id VARCHAR(255) NOT NULL,
      message TEXT NOT NULL,
      created_at TIMESTAMPTZ DEFAULT NOW()
    )
  `);
  await query(`
    CREATE TABLE IF NOT EXISTS p2p_settings (
      id INTEGER PRIMARY KEY DEFAULT 1,
      enabled_coins TEXT[] NOT NULL DEFAULT ARRAY['USDT'],
      updated_at TIMESTAMPTZ DEFAULT NOW()
    )
  `);
  await query(`
    INSERT INTO p2p_settings (id, enabled_coins)
    VALUES (1, ARRAY['USDT'])
    ON CONFLICT (id) DO NOTHING
  `);
  await query(`
    CREATE TABLE IF NOT EXISTS p2p_verified_users (
      user_id VARCHAR(255) PRIMARY KEY,
      note TEXT,
      verified_at TIMESTAMPTZ DEFAULT NOW()
    )
  `);
  await query(`
    CREATE TABLE IF NOT EXISTS p2p_payment_details (
      user_id VARCHAR(255) NOT NULL,
      method VARCHAR(100) NOT NULL,
      details JSONB NOT NULL DEFAULT '{}',
      updated_at TIMESTAMPTZ DEFAULT NOW(),
      PRIMARY KEY (user_id, method)
    )
  `);
}

export async function initNotifications() {
  await query(`
    CREATE TABLE IF NOT EXISTS notifications (
      id SERIAL PRIMARY KEY,
      title VARCHAR(255) NOT NULL,
      body TEXT NOT NULL,
      type VARCHAR(30) NOT NULL DEFAULT 'system',
      icon VARCHAR(50),
      is_active BOOLEAN NOT NULL DEFAULT true,
      created_at TIMESTAMPTZ DEFAULT NOW()
    )
  `);
  await query(`
    CREATE TABLE IF NOT EXISTS notification_reads (
      notification_id INTEGER REFERENCES notifications(id) ON DELETE CASCADE,
      user_id VARCHAR(255) NOT NULL,
      read_at TIMESTAMPTZ DEFAULT NOW(),
      PRIMARY KEY (notification_id, user_id)
    )
  `);
  await query(`
    CREATE TABLE IF NOT EXISTS notification_dismissals (
      notification_id INTEGER REFERENCES notifications(id) ON DELETE CASCADE,
      user_id VARCHAR(255) NOT NULL,
      dismissed_at TIMESTAMPTZ DEFAULT NOW(),
      PRIMARY KEY (notification_id, user_id)
    )
  `);
  const existing = await query(`SELECT COUNT(*) as cnt FROM notifications`);
  if (parseInt(existing[0]?.cnt ?? "0") === 0) {
    await query(`
      INSERT INTO notifications (title, body, type, icon) VALUES
      ('Welcome to CryptoX!', 'Your account is set up and ready. Start trading with live market data.', 'system', 'star'),
      ('BTC all-time high approaching', 'Bitcoin is up +4.1% today and nearing key resistance at $75,000.', 'price', 'trending-up'),
      ('Staking rewards accruing', 'Your ETH staking position is earning 4.2% APY. Rewards update daily.', 'staking', 'percent'),
      ('New earn products available', 'INJ High Yield Staking at 22.5% APY is now live. Subscribe today.', 'promo', 'gift')
    `);
  }
}

export async function initKyc() {
  await query(`
    CREATE TABLE IF NOT EXISTS kyc_submissions (
      id SERIAL PRIMARY KEY,
      user_id VARCHAR(255) NOT NULL,
      level INTEGER NOT NULL CHECK (level IN (1, 2)),
      status VARCHAR(20) NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'under_review', 'approved', 'rejected')),
      first_name VARCHAR(100),
      last_name VARCHAR(100),
      date_of_birth VARCHAR(20),
      nationality VARCHAR(100),
      country VARCHAR(100),
      address TEXT,
      document_type VARCHAR(30),
      document_front TEXT,
      document_back TEXT,
      selfie TEXT,
      rejection_reason TEXT,
      reviewed_by VARCHAR(255),
      reviewed_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ DEFAULT NOW(),
      updated_at TIMESTAMPTZ DEFAULT NOW()
    )
  `);
  await query(`
    CREATE INDEX IF NOT EXISTS kyc_user_id_idx ON kyc_submissions (user_id)
  `);
}

export async function initAdminUsers() {
  await query(`
    CREATE TABLE IF NOT EXISTS admin_users (
      user_id VARCHAR(255) PRIMARY KEY,
      granted_at TIMESTAMPTZ DEFAULT NOW()
    )
  `);
}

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
