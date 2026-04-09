import { Router } from "express";
import { query, queryOne } from "../lib/db";
import { randomUUID } from "crypto";

const router = Router();

function requireUser(req: any, res: any): string | null {
  const userId = req.headers["x-user-id"] as string;
  if (!userId || userId.trim() === "") {
    res.status(401).json({ error: "Unauthorized: x-user-id header required" });
    return null;
  }
  return userId.trim();
}

// GET /api/wallet/balances
router.get("/wallet/balances", async (req, res) => {
  const userId = requireUser(req, res);
  if (!userId) return;
  try {
    const rows = await query(
      `SELECT coin, CAST(available AS FLOAT) as available, CAST(locked AS FLOAT) as locked, updated_at
       FROM user_balances WHERE user_id = $1 AND (available > 0 OR locked > 0)
       ORDER BY available DESC`,
      [userId]
    );
    res.json({ balances: rows });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/wallet/deposit-address/:coin?network=...
router.get("/wallet/deposit-address/:coin", async (req, res) => {
  const userId = requireUser(req, res);
  if (!userId) return;
  const { coin } = req.params;
  const network = (req.query.network as string) || coin;
  try {
    const row = await queryOne(
      `SELECT coin, network, address, memo, label FROM admin_deposit_addresses
       WHERE coin = $1 AND network = $2`,
      [coin.toUpperCase(), network.toUpperCase()]
    );
    if (!row) {
      return res.status(404).json({ error: "No deposit address configured for this coin/network" });
    }
    res.json(row);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/wallet/deposit-networks/:coin — list available networks for a coin
router.get("/wallet/deposit-networks/:coin", async (_req, res) => {
  const { coin } = _req.params;
  try {
    const rows = await query(
      `SELECT coin, network, label FROM admin_deposit_addresses WHERE coin = $1`,
      [coin.toUpperCase()]
    );
    res.json({ networks: rows });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/wallet/deposit-request — user marks they've sent a deposit
router.post("/wallet/deposit-request", async (req, res) => {
  const userId = requireUser(req, res);
  if (!userId) return;
  const { coin, network, amount, txHash, note } = req.body;
  if (!coin || !network) return res.status(400).json({ error: "coin and network required" });
  try {
    const id = randomUUID();
    await query(
      `INSERT INTO deposit_requests (id, user_id, coin, network, amount, tx_hash, status, note)
       VALUES ($1,$2,$3,$4,$5,$6,'pending',$7)`,
      [id, userId, coin.toUpperCase(), network.toUpperCase(), amount ?? null, txHash ?? null, note ?? null]
    );
    res.json({ id, status: "pending" });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/wallet/withdraw
router.post("/wallet/withdraw", async (req, res) => {
  const userId = requireUser(req, res);
  if (!userId) return;
  const { coin, network, amount, toAddress, memo } = req.body;
  if (!coin || !network || !amount || !toAddress) {
    return res.status(400).json({ error: "coin, network, amount, toAddress required" });
  }
  const amt = parseFloat(amount);
  if (isNaN(amt) || amt <= 0) return res.status(400).json({ error: "Invalid amount" });

  try {
    const bal = await queryOne(
      `SELECT CAST(available AS FLOAT) as available FROM user_balances WHERE user_id=$1 AND coin=$2`,
      [userId, coin.toUpperCase()]
    );
    if (!bal || (bal as any).available < amt) {
      return res.status(400).json({ error: "Insufficient balance" });
    }
    const id = randomUUID();
    await query(
      `UPDATE user_balances SET locked = locked + $1, updated_at = NOW() WHERE user_id=$2 AND coin=$3`,
      [amt, userId, coin.toUpperCase()]
    );
    await query(
      `UPDATE user_balances SET available = available - $1, updated_at = NOW() WHERE user_id=$2 AND coin=$3`,
      [amt, userId, coin.toUpperCase()]
    );
    await query(
      `INSERT INTO withdrawal_requests (id, user_id, coin, network, amount, to_address, memo, status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,'pending')`,
      [id, userId, coin.toUpperCase(), network.toUpperCase(), amt, toAddress, memo ?? null]
    );
    res.json({ id, status: "pending" });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
