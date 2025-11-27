import { createClient } from "@supabase/supabase-js";
import { ENV } from "./env";

// Client for public operations (Login, SignUp)
export const supabase = createClient(ENV.SUPABASE_URL, ENV.SUPABASE_ANON_KEY);
// Admin client for privileged operations
export const supabaseAdmin = createClient(
  ENV.SUPABASE_URL,
  ENV.SUPABASE_ANON_KEY,
  {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  }
);
