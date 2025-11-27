import { NextFunction, Response } from "express";
import { AuthRequest } from "../types";
import { ParentService } from "../services/parent.service";
import { supabase } from "../config/supabase";

export class ParentController {
  /**
   * Parent signup
   */
  static async signup(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const result = await ParentService.signup(req.body);

      res.status(201).json({
        success: true,
        message:
          "Account created successfully. Please check your email to verify your account.",
        data: {
          user: {
            id: result.user.id,
            email: result.user.email,
          },
          profile: result.profile,
        },
      });
    } catch (error) {
      next(error);
    }
  }
  /**
   * Parent Login
   */
  static async login(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { email, password } = req.body;

      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        return res.status(401).json({
          success: false,
          message: "Invalid credentials",
        });
      }

      // Get parent profile
      const profile = await ParentService.getProfile(data.user.id);

      res.json({
        success: true,
        message: "Login successful",
        data: {
          user: {
            id: data.user.id,
            email: data.user.email,
          },
          profile,
          session: {
            access_token: data.session.access_token,
            refresh_token: data.session.refresh_token,
            expires_at: data.session.expires_at,
          },
        },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Parent logout
   */
  static async logout(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const authHeader = req.headers.authorization;
      const token = authHeader?.substring(7);

      if (token) {
        await supabase.auth.signOut();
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
   * Get parent profile
   */
  static async getProfile(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const profile = await ParentService.getProfile(req.user!.id);

      res.json({
        success: true,
        data: profile,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Update parent profile
   */
  static async updateProfile(
    req: AuthRequest,
    res: Response,
    next: NextFunction
  ) {
    try {
      const profile = await ParentService.updateProfile(req.user!.id, req.body);

      res.json({
        success: true,
        message: "Profile updated successfully",
        data: profile,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Request password reset
   */
  static async requestPasswordReset(
    req: AuthRequest,
    res: Response,
    next: NextFunction
  ) {
    try {
      const { email } = req.body;

      await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${process.env.APP_URL}/reset-password`,
      });

      res.json({
        success: true,
        message: "Password reset email sent. Please check your inbox.",
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Update password
   */
  static async updatePassword(
    req: AuthRequest,
    res: Response,
    next: NextFunction
  ) {
    try {
      const { password } = req.body;

      const { error } = await supabase.auth.updateUser({
        password,
      });

      if (error) {
        throw error;
      }

      res.json({
        success: true,
        message: "Password updated successfully",
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Refresh session
   */
  static async refreshSession(
    req: AuthRequest,
    res: Response,
    next: NextFunction
  ) {
    try {
      const { refresh_token } = req.body;

      const { data, error } = await supabase.auth.refreshSession({
        refresh_token,
      });

      if (error || !data.session) {
        return res.status(401).json({
          success: false,
          message: "Invalid refresh token",
        });
      }

      res.json({
        success: true,
        data: {
          session: {
            access_token: data.session.access_token,
            refresh_token: data.session.refresh_token,
            expires_at: data.session.expires_at,
          },
        },
      });
    } catch (error) {
      next(error);
    }
  }
}
