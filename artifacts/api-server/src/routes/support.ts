import { Router } from "express";
import { createTicket, tickets } from "../lib/supportSocket";
import { logger } from "../lib/logger";

const ADMIN_KEY = process.env["ADMIN_SECRET"] ?? "cryptox-admin-2024";

function isAdmin(req: any): boolean {
  return req.headers["x-admin-key"] === ADMIN_KEY;
}

const router = Router();

router.post("/support/tickets", (req, res) => {
  const { userId, userName, subject, firstMessage } = req.body;
  if (!userId || !subject || !firstMessage) {
    return res.status(400).json({ error: "userId, subject, and firstMessage are required" });
  }
  const ticket = createTicket(
    String(userId),
    String(userName ?? "Anonymous"),
    String(subject).slice(0, 200),
    String(firstMessage).slice(0, 2000),
  );
  res.status(201).json({ ticket });
});

router.get("/support/tickets", (req, res) => {
  const { userId } = req.query;
  if (isAdmin(req)) {
    const all = Array.from(tickets.values()).sort((a, b) => b.updatedAt - a.updatedAt);
    return res.json({ tickets: all });
  }
  if (!userId) return res.status(400).json({ error: "userId required" });
  const userTickets = Array.from(tickets.values())
    .filter((t) => t.userId === String(userId))
    .sort((a, b) => b.updatedAt - a.updatedAt);
  res.json({ tickets: userTickets });
});

router.get("/support/tickets/:id", (req, res) => {
  const ticket = tickets.get(req.params["id"]);
  if (!ticket) return res.status(404).json({ error: "Ticket not found" });
  res.json({ ticket });
});

router.patch("/support/tickets/:id", (req, res) => {
  if (!isAdmin(req)) return res.status(403).json({ error: "Forbidden" });
  const ticket = tickets.get(req.params["id"]);
  if (!ticket) return res.status(404).json({ error: "Ticket not found" });
  const { status, priority } = req.body;
  if (status) ticket.status = status;
  if (priority) ticket.priority = priority;
  ticket.updatedAt = Date.now();
  logger.info({ id: req.params["id"], status, priority }, "Ticket updated by admin");
  res.json({ ticket });
});

export default router;
