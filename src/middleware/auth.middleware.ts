import { Request, Response, NextFunction } from "express";
import { AuthService } from "../services/auth.service";
import { ChildService } from "../services/child.service";
import { UnauthorizedError } from "../utils/errors";
import { AuthRequest } from "../types";

/**
 * Verify parent authentication
 */
export const authenticateParent = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      throw new UnauthorizedError("No token provided");
    }

    const token = authHeader.substring(7);
    const user = await AuthService.verifyParentToken(token);

    req.user = {
      id: user.id,
      email: user.email!,
      role: "parent",
    };

    next();
  } catch (error) {
    next(error);
  }
};

/**
 * Verify child authentication
 */
export const authenticateChild = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      throw new UnauthorizedError("No token provided");
    }

    const token = authHeader.substring(7);
    const session = await AuthService.verifyChildSession(token);

    // Get child profile (without PIN)
    const { data: child, error } = await require("../config/supabase")
      .supabaseAdmin.from("child_profiles")
      .select("id, parent_id, display_name, avatar_url, grade_level, is_active")
      .eq("id", session.childId)
      .single();

    if (error || !child || !child.is_active) {
      throw new UnauthorizedError("Invalid child session");
    }

    req.child = child;
    req.user = {
      id: child.id,
      email: "", // Children don't have email
      role: "child",
    };

    next();
  } catch (error) {
    next(error);
  }
};

/**
 * Verify either parent or child authentication
 */
export const authenticateUser = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      throw new UnauthorizedError("No token provided");
    }

    const token = authHeader.substring(7);

    // Try parent auth first
    try {
      const user = await AuthService.verifyParentToken(token);
      req.user = {
        id: user.id,
        email: user.email!,
        role: "parent",
      };
      return next();
    } catch (parentError) {
      // Try child auth
      try {
        const session = await AuthService.verifyChildSession(token);
        const { data: child } = await require("../config/supabase")
          .supabaseAdmin.from("child_profiles")
          .select("id, parent_id, display_name, avatar_url, is_active")
          .eq("id", session.childId)
          .single();

        if (child && child.is_active) {
          req.child = child;
          req.user = {
            id: child.id,
            email: "",
            role: "child",
          };
          return next();
        }
      } catch (childError) {
        // Both failed
      }
    }

    throw new UnauthorizedError("Invalid authentication");
  } catch (error) {
    next(error);
  }
};
