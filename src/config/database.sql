-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Parent profiles table
CREATE TABLE parent_profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL,
  phone TEXT,
  verified BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Child profiles table
CREATE TABLE child_profiles (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  parent_id UUID NOT NULL REFERENCES parent_profiles(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL,
  avatar_url TEXT,
  date_of_birth DATE NOT NULL,
  grade_level TEXT,
  pin_code TEXT NOT NULL,
  pin_attempts INTEGER DEFAULT 0,
  locked_until TIMESTAMPTZ,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  CONSTRAINT age_check CHECK (date_of_birth <= CURRENT_DATE - INTERVAL '3 years')
);

-- Child sessions table
CREATE TABLE child_sessions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  child_id UUID NOT NULL REFERENCES child_profiles(id) ON DELETE CASCADE,
  session_token TEXT UNIQUE NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Activity logs table
CREATE TABLE child_access_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  child_id UUID REFERENCES child_profiles(id) ON DELETE CASCADE,
  parent_id UUID REFERENCES parent_profiles(id),
  action TEXT NOT NULL,
  timestamp TIMESTAMPTZ DEFAULT NOW(),
  ip_address INET,
  device_info JSONB
);

-- Indexes
CREATE INDEX idx_child_profiles_parent_id ON child_profiles(parent_id);
CREATE INDEX idx_child_sessions_child_id ON child_sessions(child_id);
CREATE INDEX idx_child_sessions_expires_at ON child_sessions(expires_at);
CREATE INDEX idx_access_logs_child_id ON child_access_logs(child_id);
CREATE INDEX idx_access_logs_timestamp ON child_access_logs(timestamp DESC);

-- Row Level Security Policies
ALTER TABLE parent_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE child_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE child_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE child_access_logs ENABLE ROW LEVEL SECURITY;

-- Parents can view and update their own profile
CREATE POLICY "Parents can view own profile"
  ON parent_profiles FOR SELECT
  USING (auth.uid() = id);

CREATE POLICY "Parents can update own profile"
  ON parent_profiles FOR UPDATE
  USING (auth.uid() = id);

-- Parents can manage their own children
CREATE POLICY "Parents can view own children"
  ON child_profiles FOR SELECT
  USING (parent_id = auth.uid());

CREATE POLICY "Parents can insert children"
  ON child_profiles FOR INSERT
  WITH CHECK (parent_id = auth.uid());

CREATE POLICY "Parents can update own children"
  ON child_profiles FOR UPDATE
  USING (parent_id = auth.uid());

CREATE POLICY "Parents can delete own children"
  ON child_profiles FOR DELETE
  USING (parent_id = auth.uid());

-- Service role can manage all sessions (for cleanup)
CREATE POLICY "Service can manage sessions"
  ON child_sessions FOR ALL
  USING (true);

-- Parents can view activity logs for their children
CREATE POLICY "Parents can view child activity"
  ON child_access_logs FOR SELECT
  USING (
    parent_id = auth.uid() OR
    child_id IN (SELECT id FROM child_profiles WHERE parent_id = auth.uid())
  );

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ language 'plpgsql';

-- Triggers
CREATE TRIGGER update_parent_profiles_updated_at
  BEFORE UPDATE ON parent_profiles
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_child_profiles_updated_at
  BEFORE UPDATE ON child_profiles
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Function to clean up expired sessions
CREATE OR REPLACE FUNCTION cleanup_expired_sessions()
RETURNS void AS $$
BEGIN
  DELETE FROM child_sessions WHERE expires_at < NOW();
END;
$$ LANGUAGE plpgsql;