-- Foreign-key columns are not indexed automatically in PostgreSQL.
CREATE INDEX idx_jobs_company_id     ON jobs (company_id);
CREATE INDEX idx_interviews_job_id   ON interviews (job_id);
CREATE INDEX idx_notes_job_id        ON notes (job_id);

-- Supports the default All Jobs sort, dashboard deadline lookups, and URL lookups.
CREATE INDEX idx_jobs_archived_deadline ON jobs (archived, deadline);
CREATE INDEX idx_interviews_date        ON interviews (interview_date);
CREATE INDEX idx_jobs_job_url           ON jobs (job_url);
