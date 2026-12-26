import { Router } from "express";
import { authLimiter } from "../../middleware/rateLimit.middleware.js";
import { login, logout } from "./auth.controller.js";

const router = Router();

router.post("/login", authLimiter, login);
router.get("/logout", logout);

export default router;
