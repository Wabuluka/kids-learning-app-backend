import { Router } from "express";
import { ChildController } from "../controllers/child.controller";
import {
  authenticateParent,
  authenticateChild,
} from "../middleware/auth.middleware";
import {
  validateBody,
  validateParams,
} from "../middleware/validation.middleware";
import { pinLimiter } from "../middleware/rateLimit.middleware";
import {
  ChildCreateSchema,
  ChildLoginSchema,
  ChildUpdateSchema,
  PinResetSchema,
} from "../utils/validation";
import { z } from "zod";

const router = Router();

// Child login (public)
router.post(
  "/login",
  pinLimiter,
  validateBody(ChildLoginSchema),
  ChildController.loginChild
);

// Child logout
router.post("/logout", authenticateChild, ChildController.logoutChild);

// Parent-only routes
router.post(
  "/",
  authenticateParent,
  validateBody(ChildCreateSchema),
  ChildController.createChild
);

router.get("/", authenticateParent, ChildController.getChildren);

router.get(
  "/:childId",
  authenticateParent,
  validateParams(z.object({ childId: z.string().uuid() })),
  ChildController.getChildById
);

router.put(
  "/:childId",
  authenticateParent,
  validateParams(z.object({ childId: z.string().uuid() })),
  validateBody(ChildUpdateSchema),
  ChildController.updateChild
);

router.delete(
  "/:childId",
  authenticateParent,
  validateParams(z.object({ childId: z.string().uuid() })),
  ChildController.deleteChild
);

router.put(
  "/:childId/pin",
  authenticateParent,
  validateParams(z.object({ childId: z.string().uuid() })),
  validateBody(PinResetSchema),
  ChildController.resetPin
);

router.get(
  "/:childId/activity",
  authenticateParent,
  validateParams(z.object({ childId: z.string().uuid() })),
  ChildController.getChildActivity
);

router.post(
  "/:childId/suspend",
  authenticateParent,
  validateParams(z.object({ childId: z.string().uuid() })),
  ChildController.suspendChild
);

router.post(
  "/:childId/activate",
  authenticateParent,
  validateParams(z.object({ childId: z.string().uuid() })),
  ChildController.activateChild
);

export default router;
