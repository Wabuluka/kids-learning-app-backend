import { supabaseAdmin } from "../config/supabase";
import { ChildProfile, ChildCreateData } from "../types";
import { EncryptionUtil } from "../utils/encryption";
import {
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from "../utils/errors";

const MAX_PIN_ATTEMPTS = parseInt(process.env.CHILD_PIN_MAX_ATTEMPTS || "5");

export class ChildService {
  /**
   * Create child profile
   */
  static async createChild(
    parentId: string,
    data: ChildCreateData
  ): Promise<ChildProfile> {
    // Hash the PIN
    const hashedPin = await EncryptionUtil.hashPin(data.pin_code);

    const { data: childData, error } = await supabaseAdmin
      .from("child_profiles")
      .insert({
        parent_id: parentId,
        display_name: data.display_name,
        date_of_birth: data.date_of_birth,
        grade_level: data.grade_level,
        pin_code: hashedPin,
        avatar_url: data.avatar_url,
        is_active: true,
      })
      .select()
      .single();

    if (error) {
      console.log(error);
      throw new Error("Failed to create child profile");
    }

    return childData;
  }

  /**
   * Get all children for a parent
   */
  static async getChildrenByParent(
    parentId: string
  ): Promise<Omit<ChildProfile, "pin_code" | "updated_at">[]> {
    const { data, error } = await supabaseAdmin
      .from("child_profiles")
      .select(
        "id, parent_id, display_name, avatar_url, date_of_birth, grade_level, is_active, created_at"
      )
      .eq("parent_id", parentId)
      .order("created_at", { ascending: false });

    if (error) {
      throw new Error("Failed to fetch children");
    }

    return (data || []) as Omit<ChildProfile, "pin_code" | "updated_at">[];
  }

  /**
   * Get child by ID
   */
  static async getChildById(
    childId: string,
    parentId: string
  ): Promise<ChildProfile> {
    const { data, error } = await supabaseAdmin
      .from("child_profiles")
      .select("*")
      .eq("id", childId)
      .eq("parent_id", parentId)
      .single();

    if (error || !data) {
      throw new NotFoundError("Child profile not found");
    }

    return data;
  }

  /**
   * Update child profile
   */
  static async updateChild(
    childId: string,
    parentId: string,
    updates: Partial<ChildProfile>
  ): Promise<ChildProfile> {
    // Remove sensitive fields that shouldn't be updated this way
    const { pin_code, parent_id, ...safeUpdates } = updates as any;

    const { data, error } = await supabaseAdmin
      .from("child_profiles")
      .update(safeUpdates)
      .eq("id", childId)
      .eq("parent_id", parentId)
      .select()
      .single();

    if (error || !data) {
      throw new Error("Failed to update child profile");
    }

    return data;
  }

  /**
   * Delete child profile
   */
  static async deleteChild(childId: string, parentId: string): Promise<void> {
    const { error } = await supabaseAdmin
      .from("child_profiles")
      .delete()
      .eq("id", childId)
      .eq("parent_id", parentId);

    if (error) {
      throw new Error("Failed to delete child profile");
    }
  }

  /**
   * Verify child PIN and return child if valid
   */
  static async verifyChildPin(
    childId: string,
    pin: string
  ): Promise<ChildProfile> {
    const { data: child, error } = await supabaseAdmin
      .from("child_profiles")
      .select("*")
      .eq("id", childId)
      .single();

    if (error || !child) {
      throw new NotFoundError("Child profile not found");
    }

    // Check if child is locked
    if (child.locked_until && new Date(child.locked_until) > new Date()) {
      const minutesLeft = Math.ceil(
        (new Date(child.locked_until).getTime() - Date.now()) / 60000
      );
      throw new UnauthorizedError(
        `Account locked. Try again in ${minutesLeft} minutes.`
      );
    }

    // Check if child is active
    if (!child.is_active) {
      throw new UnauthorizedError("Child account is inactive");
    }

    // Verify PIN
    const isValidPin = await EncryptionUtil.verifyPin(pin, child.pin_code);

    if (!isValidPin) {
      // Increment failed attempts
      const newAttempts = (child.pin_attempts || 0) + 1;
      const updates: any = { pin_attempts: newAttempts };

      // Lock account if max attempts reached
      if (newAttempts >= MAX_PIN_ATTEMPTS) {
        const lockUntil = new Date();
        lockUntil.setMinutes(lockUntil.getMinutes() + 30); // Lock for 30 minutes
        updates.locked_until = lockUntil.toISOString();
      }

      await supabaseAdmin
        .from("child_profiles")
        .update(updates)
        .eq("id", childId);

      const attemptsLeft = MAX_PIN_ATTEMPTS - newAttempts;
      if (attemptsLeft > 0) {
        throw new UnauthorizedError(
          `Invalid PIN. ${attemptsLeft} attempts remaining.`
        );
      } else {
        throw new UnauthorizedError(
          "Too many failed attempts. Account locked for 30 minutes."
        );
      }
    }

    // Reset failed attempts on successful login
    await supabaseAdmin
      .from("child_profiles")
      .update({ pin_attempts: 0, locked_until: null })
      .eq("id", childId);

    return child;
  }

  /**
   * Reset child PIN
   */
  static async resetPin(
    childId: string,
    parentId: string,
    newPin: string
  ): Promise<void> {
    const hashedPin = await EncryptionUtil.hashPin(newPin);

    const { error } = await supabaseAdmin
      .from("child_profiles")
      .update({
        pin_code: hashedPin,
        pin_attempts: 0,
        locked_until: null,
      })
      .eq("id", childId)
      .eq("parent_id", parentId);

    if (error) {
      throw new Error("Failed to reset PIN");
    }
  }

  /**
   * Get child activity logs
   */
  static async getChildActivity(
    childId: string,
    parentId: string,
    limit: number = 50
  ) {
    // Verify parent owns this child
    await this.getChildById(childId, parentId);

    const { data, error } = await supabaseAdmin
      .from("child_access_logs")
      .select("*")
      .eq("child_id", childId)
      .order("timestamp", { ascending: false })
      .limit(limit);

    if (error) {
      throw new Error("Failed to fetch activity logs");
    }

    return data || [];
  }
}
