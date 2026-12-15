import { Router } from "express";
import { clearSession } from "../../lib/auth";

const router = Router();
router.post("/", (_req, res) => {
  clearSession(res);
  res.json({ ok: true });
});
export default router;
