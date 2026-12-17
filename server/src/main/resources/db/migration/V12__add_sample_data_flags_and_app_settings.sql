-- Rows created by "Load sample data" are flagged so they can be removed later without touching the user's own data.
-- Interviews, notes, and status changes belong to a job and are removed with it.
ALTER TABLE company         ADD COLUMN sample BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE jobs            ADD COLUMN sample BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE profile         ADD COLUMN sample BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE profile_entries ADD COLUMN sample BOOLEAN NOT NULL DEFAULT FALSE;

-- Small key-value store for application state, such as whether sample data was ever loaded.
CREATE TABLE app_settings (
    setting_key   VARCHAR(100) PRIMARY KEY,
    setting_value TEXT         NOT NULL,
    updated_at    TIMESTAMP    NOT NULL DEFAULT NOW()
);
