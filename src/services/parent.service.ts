import { supabase, supabaseAdmin } from "../config/supabase";
import { ParentProfile, ParentSignupData } from "../types";
import { ConflictError, NotFoundError } from "../utils/errors";

export class ParentService {
  /**
   * Create parent account
   */
  static async signup(
    data: ParentSignupData
  ): Promise<{ user: any; profile: ParentProfile }> {
    // Create auth user
    const { data: authData, error: authError } = await supabase.auth.signUp({
      email: data.email,
      password: data.password,
    });

    if (authError) {
      if (authError.message.includes("already registered")) {
        throw new ConflictError("Email already registered");
      }
      throw new Error(authError.message);
    }

    if (!authData.user) {
      throw new Error("Failed to create user");
    }

    // Create parent profile
    const { data: profileData, error: profileError } = await supabaseAdmin
      .from("parent_profiles")
      .insert({
        id: authData.user.id,
        email: data.email,
        full_name: data.full_name,
        phone: data.phone,
        verified: false,
      })
      .select()
      .single();

    console.log("This an error: ", profileError);

    if (profileError) {
      // Rollback: delete auth user if profile creation fails
      await supabaseAdmin.auth.admin.deleteUser(authData.user.id);
      throw new Error("Failed to create parent profile");
    }

    return {
      user: authData.user,
      profile: profileData,
    };
  }

  /**
   * Get parent profile
   */
  static async getProfile(parentId: string): Promise<ParentProfile> {
    const { data, error } = await supabaseAdmin
      .from("parent_profiles")
      .select("*")
      .eq("id", parentId)
      .single();

    if (error || !data) throw new NotFoundError("Parent profile not found");

    return data;
  }

  /**
   * Update parent profile
   */
  static async updateProfile(
    parentId: string,
    updates: Partial<ParentProfile>
  ): Promise<ParentProfile> {
    const { data, error } = await supabaseAdmin
      .from("parent_profiles")
      .update(updates)
      .eq("id", parentId)
      .select()
      .single();

    if (error || !data) throw new Error("Failed to update parent profile");
    return data;
  }
}
