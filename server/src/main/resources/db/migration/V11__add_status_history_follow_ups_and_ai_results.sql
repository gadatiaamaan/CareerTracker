-- Every status a job has been in, so the app can show a timeline and measure response rates.
CREATE TABLE status_changes (
    id          BIGSERIAL PRIMARY KEY,
    job_id      BIGINT      NOT NULL REFERENCES jobs (id) ON DELETE CASCADE,
    from_status VARCHAR(50),
    to_status   VARCHAR(50) NOT NULL,
    changed_at  TIMESTAMP   NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_status_changes_from
        CHECK (from_status IN ('Wishlist', 'Applied', 'Interview', 'Offer', 'Rejected', 'Withdrawn')),
    CONSTRAINT chk_status_changes_to
        CHECK (to_status IN ('Wishlist', 'Applied', 'Interview', 'Offer', 'Rejected', 'Withdrawn'))
);

CREATE INDEX idx_status_changes_job_id ON status_changes (job_id);

-- Existing jobs have no history yet: record their current status, dated when they were applied to
-- (or saved, for jobs never applied to).
INSERT INTO status_changes (job_id, from_status, to_status, changed_at)
SELECT id, NULL, applied_status, COALESCE(applied_date::timestamp, created_at)
FROM jobs;

ALTER TABLE jobs
    ADD COLUMN follow_up_date  DATE,
    ADD COLUMN tailored_resume TEXT,
    ADD COLUMN fit_analysis    JSONB;

CREATE INDEX idx_jobs_follow_up_date ON jobs (follow_up_date) WHERE follow_up_date IS NOT NULL;

-- Notes can now be edited.
ALTER TABLE notes ADD COLUMN updated_at TIMESTAMP;
