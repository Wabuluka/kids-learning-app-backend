import { Router } from "express";
import { ParentController } from "../controllers/parent.controller";
import { authenticateParent } from "../middleware/auth.middleware";
import { validateBody } from "../middleware/validation.middleware";
import { authLimiter } from "../middleware/rateLimit.middleware";
import { ParentSignupSchema, ParentLoginSchema } from "../utils/validation";

const router = Router();

// Public routes
router.post(
  "/signup",
  authLimiter,
  validateBody(ParentSignupSchema),
  ParentController.signup
);

router.post(
  "/login",
  authLimiter,
  validateBody(ParentLoginSchema),
  ParentController.login
);

router.post("/logout", ParentController.logout);

router.post(
  "/password-reset",
  authLimiter,
  ParentController.requestPasswordReset
);

router.post("/refresh", ParentController.refreshSession);

// Protected routes
router.get("/profile", authenticateParent, ParentController.getProfile);

router.put("/profile", authenticateParent, ParentController.updateProfile);

router.put("/password", authenticateParent, ParentController.updatePassword);

export default router;
