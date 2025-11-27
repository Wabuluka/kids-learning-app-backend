import jwt from "jsonwebtoken";
import { supabase, supabaseAdmin } from "../config/supabase";
import { EncryptionUtil } from "../utils/encryption";
import { UnauthorizedError } from "../utils/errors";
import { ENV } from "../config/env";

const JWT_SECRET = ENV.JWT_SECRET!;
const CHILD_SESSION_SECRET = ENV.CHILD_SESSION_SECRET!;
const CHILD_SESSION_DURATION_HOURS = parseInt(
  ENV.CHILD_SESSION_DURATION_HOURS || "2"
);

export class AuthService {
  /**
   * Verify parent JWT token from Supabase
   */
  static async verifyParentToken(token: string) {
    try {
      const { data, error } = await supabase.auth.getUser(token);

      if (error || !data.user) {
        throw new UnauthorizedError("Invalid or expired token");
      }

      return data.user;
    } catch (error) {
      throw new UnauthorizedError("Invalid or expired token");
    }
  }

  /**
   * Create a child session
   */
  static async createChildSession(childId: string): Promise<string> {
    const sessionToken = EncryptionUtil.generateSessionToken();
    const expiresAt = new Date();
    expiresAt.setHours(expiresAt.getHours() + CHILD_SESSION_DURATION_HOURS);

    const { error } = await supabaseAdmin.from("child_sessions").insert({
      child_id: childId,
      session_token: sessionToken,
      expires_at: expiresAt.toISOString(),
    });

    if (error) {
      throw new Error("Failed to create child session");
    }

    // Create JWT token for child session
    const token = jwt.sign(
      {
        childId,
        sessionToken,
        type: "child",
      },
      CHILD_SESSION_SECRET,
      { expiresIn: `${CHILD_SESSION_DURATION_HOURS}h` }
    );

    return token;
  }

  /**
   * Verify child session token
   */
  static async verifyChildSession(token: string) {
    try {
      const decoded = jwt.verify(token, CHILD_SESSION_SECRET) as {
        childId: string;
        sessionToken: string;
        type: string;
      };

      if (decoded.type !== "child") {
        throw new UnauthorizedError("Invalid token type");
      }

      // Verify session exists and is not expired
      const { data, error } = await supabaseAdmin
        .from("child_sessions")
        .select("*")
        .eq("child_id", decoded.childId)
        .eq("session_token", decoded.sessionToken)
        .gt("expires_at", new Date().toISOString())
        .single();

      if (error || !data) {
        throw new UnauthorizedError("Invalid or expired session");
      }

      return decoded;
    } catch (error) {
      throw new UnauthorizedError("Invalid or expired session");
    }
  }

  /**
   * Invalidate child session
   */
  static async invalidateChildSession(sessionToken: string): Promise<void> {
    await supabaseAdmin
      .from("child_sessions")
      .delete()
      .eq("session_token", sessionToken);
  }

  /**
   * Cleanup expired sessions
   */
  static async cleanupExpiredSessions(): Promise<void> {
    await supabaseAdmin
      .from("child_sessions")
      .delete()
      .lt("expires_at", new Date().toISOString());
  }

  /**
   * Log child activity
   */
  static async logChildActivity(
    childId: string,
    parentId: string,
    action: string,
    ipAddress?: string,
    deviceInfo?: any
  ): Promise<void> {
    await supabaseAdmin.from("child_access_logs").insert({
      child_id: childId,
      parent_id: parentId,
      action,
      ip_address: ipAddress,
      device_info: deviceInfo,
    });
  }
}
