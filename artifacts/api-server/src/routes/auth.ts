import { Router } from "express";
import { query, queryOne } from "../lib/db";

const router = Router();

const ADMIN_KEY = process.env["ADMIN_KEY"] ?? "cryptox-admin-2024";

function requireAdmin(req: any, res: any): boolean {
  if (req.headers["x-admin-key"] !== ADMIN_KEY) {
    res.status(403).json({ error: "Forbidden" });
    return false;
  }
  return true;
}

// GET /api/auth/check-admin — check if a user is admin (uses x-user-id header)
router.get("/auth/check-admin", async (req, res) => {
  const userId = (req.headers["x-user-id"] as string)?.trim();
  if (!userId) return res.status(400).json({ isAdmin: false });
  try {
    const row = await queryOne(`SELECT user_id FROM admin_users WHERE user_id = $1`, [userId]);
    res.json({ isAdmin: !!row });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/admin/users/:userId/grant-admin — grant admin (X-Admin-Key protected)
router.post("/admin/users/:userId/grant-admin", async (req, res) => {
  if (!requireAdmin(req, res)) return;
  const { userId } = req.params;
  try {
    await query(
      `INSERT INTO admin_users (user_id) VALUES ($1) ON CONFLICT DO NOTHING`,
      [userId]
    );
    res.json({ ok: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/admin/users/:userId/grant-admin — revoke admin (X-Admin-Key protected)
router.delete("/admin/users/:userId/grant-admin", async (req, res) => {
  if (!requireAdmin(req, res)) return;
  const { userId } = req.params;
  try {
    await query(`DELETE FROM admin_users WHERE user_id = $1`, [userId]);
    res.json({ ok: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/admin/users/admins — list all admin users (X-Admin-Key protected)
router.get("/admin/users/admins", async (req, res) => {
  if (!requireAdmin(req, res)) return;
  try {
    const rows = await query(`SELECT user_id, granted_at FROM admin_users ORDER BY granted_at DESC`);
    res.json({ admins: rows });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
