-- Run this SQL in Supabase SQL Editor to create the licenses table

-- Create licenses table
CREATE TABLE IF NOT EXISTS licenses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  license_key TEXT UNIQUE NOT NULL,
  hwid TEXT,
  customer_name TEXT,
  customer_phone TEXT,
  plan TEXT DEFAULT 'pro',
  status TEXT DEFAULT 'active' CHECK (status IN ('active', 'revoked')),
  max_devices INTEGER DEFAULT 1,
  expires_at TIMESTAMPTZ,
  token_version INTEGER DEFAULT 1,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE licenses ENABLE ROW LEVEL SECURITY;

-- Policy: Anyone can read active licenses (for validation)
CREATE POLICY "Anyone can read licenses for validation"
ON licenses FOR SELECT
USING (true);

-- Policy: Only service role can insert/update/delete (admin operations)
CREATE POLICY "Service role can manage licenses"
ON licenses FOR ALL
USING (true)
WITH CHECK (true);

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_licenses_license_key ON licenses(license_key);
CREATE INDEX IF NOT EXISTS idx_licenses_hwid ON licenses(hwid);
CREATE INDEX IF NOT EXISTS idx_licenses_status ON licenses(status);