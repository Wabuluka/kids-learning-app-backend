import { Response, NextFunction } from "express";
import { ChildService } from "../services/child.service";
import { AuthService } from "../services/auth.service";
import { AuthRequest } from "../types";
import { ENV } from "../config/env";

export class ChildController {
  /**
   * Create child profile
   */
  static async createChild(
    req: AuthRequest,
    res: Response,
    next: NextFunction
  ) {
    try {
      const child = await ChildService.createChild(req.user!.id, req.body);

      // Log activity
      await AuthService.logChildActivity(
        child.id,
        req.user!.id,
        "profile_created",
        req.ip,
        { user_agent: req.headers["user-agent"] }
      );

      // Remove PIN from response
      const { pin_code, pin_attempts, locked_until, ...safeChild } =
        child as any;

      res.status(201).json({
        success: true,
        message: "Child profile created successfully",
        data: safeChild,
      });
    } catch (error) {
      console.log(error);
      next(error);
    }
  }

  /**
   * Get all children for parent
   */
  static async getChildren(
    req: AuthRequest,
    res: Response,
    next: NextFunction
  ) {
    try {
      const children = await ChildService.getChildrenByParent(req.user!.id);

      res.json({
        success: true,
        data: children,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Get child by ID
   */
  static async getChildById(
    req: AuthRequest,
    res: Response,
    next: NextFunction
  ) {
    try {
      const { childId } = req.params;
      const child = await ChildService.getChildById(childId, req.user!.id);

      // Remove sensitive data
      const { pin_code, pin_attempts, locked_until, ...safeChild } =
        child as any;

      res.json({
        success: true,
        data: safeChild,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Update child profile
   */
  static async updateChild(
    req: AuthRequest,
    res: Response,
    next: NextFunction
  ) {
    try {
      const { childId } = req.params;
      const child = await ChildService.updateChild(
        childId,
        req.user!.id,
        req.body
      );

      // Log activity
      await AuthService.logChildActivity(
        childId,
        req.user!.id,
        "profile_updated",
        req.ip,
        {
          user_agent: req.headers["user-agent"],
          updates: Object.keys(req.body),
        }
      );

      // Remove sensitive data
      const { pin_code, pin_attempts, locked_until, ...safeChild } =
        child as any;

      res.json({
        success: true,
        message: "Child profile updated successfully",
        data: safeChild,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Delete child profile
   */
  static async deleteChild(
    req: AuthRequest,
    res: Response,
    next: NextFunction
  ) {
    try {
      const { childId } = req.params;
      await ChildService.deleteChild(childId, req.user!.id);

      // Log activity
      await AuthService.logChildActivity(
        childId,
        req.user!.id,
        "profile_deleted",
        req.ip,
        { user_agent: req.headers["user-agent"] }
      );

      res.json({
        success: true,
        message: "Child profile deleted successfully",
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Child login with PIN
   */
  static async loginChild(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { child_id, pin_code } = req.body;

      // Verify PIN
      const child = await ChildService.verifyChildPin(child_id, pin_code);

      // Create session
      const sessionToken = await AuthService.createChildSession(child.id);

      // Log activity
      await AuthService.logChildActivity(
        child.id,
        child.parent_id,
        "login",
        req.ip,
        { user_agent: req.headers["user-agent"] }
      );

      // Remove sensitive data
      const {
        pin_code: _,
        pin_attempts,
        locked_until,
        ...safeChild
      } = child as any;

      res.json({
        success: true,
        message: "Login successful",
        data: {
          child: safeChild,
          session: {
            access_token: sessionToken,
            expires_in:
              parseInt(ENV.CHILD_SESSION_DURATION_HOURS || "2") * 3600,
          },
        },
      });
    } catch (error) {
      console.log(error);
      next(error);
    }
  }

  /**
   * Child logout
   */
  static async logoutChild(
    req: AuthRequest,
    res: Response,
    next: NextFunction
  ) {
    try {
      const authHeader = req.headers.authorization;
      const token = authHeader?.substring(7);

      if (token && req.child) {
        // Extract session token from JWT
        const decoded = require("jsonwebtoken").decode(token) as any;
        if (decoded?.sessionToken) {
          await AuthService.invalidateChildSession(decoded.sessionToken);
        }

        // Log activity
        await AuthService.logChildActivity(
          req.child.id,
          req.child.parent_id,
          "logout",
          req.ip,
          { user_agent: req.headers["user-agent"] }
        );
      }

      res.json({
        success: true,
        message: "Logout successful",
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Reset child PIN (parent only)
   */
  static async resetPin(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { childId } = req.params;
      const { new_pin } = req.body;

      await ChildService.resetPin(childId, req.user!.id, new_pin);

      // Log activity
      await AuthService.logChildActivity(
        childId,
        req.user!.id,
        "pin_reset",
        req.ip,
        { user_agent: req.headers["user-agent"] }
      );

      res.json({
        success: true,
        message: "PIN reset successfully",
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Get child activity logs (parent only)
   */
  static async getChildActivity(
    req: AuthRequest,
    res: Response,
    next: NextFunction
  ) {
    try {
      const { childId } = req.params;
      const limit = parseInt(req.query.limit as string) || 50;

      const activities = await ChildService.getChildActivity(
        childId,
        req.user!.id,
        limit
      );

      res.json({
        success: true,
        data: activities,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Suspend child account (parent only)
   */
  static async suspendChild(
    req: AuthRequest,
    res: Response,
    next: NextFunction
  ) {
    try {
      const { childId } = req.params;

      await ChildService.updateChild(childId, req.user!.id, {
        is_active: false,
      });

      // Log activity
      await AuthService.logChildActivity(
        childId,
        req.user!.id,
        "account_suspended",
        req.ip,
        { user_agent: req.headers["user-agent"] }
      );

      res.json({
        success: true,
        message: "Child account suspended",
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Activate child account (parent only)
   */
  static async activateChild(
    req: AuthRequest,
    res: Response,
    next: NextFunction
  ) {
    try {
      const { childId } = req.params;

      await ChildService.updateChild(childId, req.user!.id, {
        is_active: true,
      });

      // Log activity
      await AuthService.logChildActivity(
        childId,
        req.user!.id,
        "account_activated",
        req.ip,
        { user_agent: req.headers["user-agent"] }
      );

      res.json({
        success: true,
        message: "Child account activated",
      });
    } catch (error) {
      next(error);
    }
  }
}
