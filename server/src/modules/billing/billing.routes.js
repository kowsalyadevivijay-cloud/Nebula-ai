import { Router } from "express";
import { requireAuth } from "../../middleware/auth.middleware.js";
import {
  getPlans,
  createOrder,
  verifyPayment,
  getBillingHistory,
} from "./billing.controller.js";

const router = Router();

router.use(requireAuth);
router.get("/plans", getPlans);
router.post("/create-order", createOrder);
router.post("/verify", verifyPayment);
router.post("/verify-payment", verifyPayment);
router.get("/history", getBillingHistory);

export default router;
