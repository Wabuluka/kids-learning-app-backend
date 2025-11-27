import { Request } from "express";

export interface ParentProfile {
  id: string;
  email: string;
  full_name: string;
  phone?: string;
  verified: boolean;
  created_at: string;
  updated_at: string;
}

export interface ChildProfile {
  id: string;
  parent_id: string;
  display_name: string;
  avatar_url?: string;
  date_of_birth: string;
  grade_level?: string;
  pin_code: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ParentSignupData {
  email: string;
  password: string;
  full_name: string;
  phone?: string;
}

export interface ChildCreateData {
  display_name: string;
  date_of_birth: string;
  grade_level?: string;
  pin_code: string;
  avatar_url?: string;
}

export interface AuthRequest extends Request {
  user?: {
    id: string;
    email: string;
    role: "parent" | "child";
  };
  child?: {
    id: string;
    parent_id: string;
    display_name: string;
  };
}
