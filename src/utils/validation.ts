import { z } from "zod";

export const ParentSignupSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  full_name: z.string().min(2, "Full name must be at least 2 characters"),
  phone: z.string().optional(),
});

export const ParentLoginSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(1, "Password is required"),
});

export const ChildCreateSchema = z.object({
  display_name: z.string().min(2, "Display name must be at least 2 characters"),
  date_of_birth: z.string().refine((date) => {
    const birthDate = new Date(date);
    const today = new Date();
    const age = today.getFullYear() - birthDate.getFullYear();
    return age >= 3 && age <= 18;
  }, "Child must be between 3 and 18 years old"),
  grade_level: z.string().optional(),
  pin_code: z.string().regex(/^\d{4,6}$/, "PIN must be 4-6 digits"),
  avatar_url: z.string().url().optional(),
});

export const ChildLoginSchema = z.object({
  child_id: z.string().uuid("Invalid child ID"),
  pin_code: z.string().regex(/^\d{4,6}$/, "PIN must be 4-6 digits"),
});

export const ChildUpdateSchema = z.object({
  display_name: z.string().min(2).optional(),
  grade_level: z.string().optional(),
  avatar_url: z.string().url().optional(),
  is_active: z.boolean().optional(),
});

export const PinResetSchema = z.object({
  new_pin: z.string().regex(/^\d{4,6}$/, "PIN must be 4-6 digits"),
});
