import { Router } from "express";
import { optionalAuth } from "../../lib/auth";

const router = Router();
router.get("/", optionalAuth, (req, res) => {
  res.json({ user: req.user || null });
});
export default router;
