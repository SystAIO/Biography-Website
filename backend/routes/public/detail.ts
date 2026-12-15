import { Router } from "express";
import { one } from "../../lib/db";
import { loadBiography, publicPayload } from "../../lib/biography";
import { optionalAuth } from "../../lib/auth";

const router = Router();

router.get("/:slug", optionalAuth, async (req, res) => {
  try {
    const slug = String(req.params.slug);
    const row = await one<{ id: string; status: string; live_data: any }>(
      "SELECT id, status, live_data FROM biographies WHERE slug=$1",
      [slug]
    );
    if (!row) return res.status(404).json({ error: "Biography not found." });

    const preview = req.query.preview === "1" && req.user?.role === "ADMIN";
    // An edited approved biography reverts to PENDING but keeps its last
    // approved snapshot live until the new version is approved.
    const hasLiveSnapshot = Boolean(row.live_data);
    if (!preview && row.status !== "APPROVED" && !hasLiveSnapshot) {
      return res.status(404).json({ error: "Biography not found." });
    }
    const full = await loadBiography(row.id);
    if (!full) return res.status(404).json({ error: "Biography not found." });
    res.json({ biography: preview ? full : publicPayload(full), preview });
  } catch (error) {
    console.error("Biography detail error:", error);
    res.status(500).json({ error: "Could not load biography." });
  }
});

export default router;
