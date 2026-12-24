ALTER TABLE users ADD COLUMN IF NOT EXISTS phone_verified_at timestamptz;

-- Existing accounts were created only after successful OTP verification.
UPDATE users SET phone_verified_at = created_at WHERE phone_verified_at IS NULL;
