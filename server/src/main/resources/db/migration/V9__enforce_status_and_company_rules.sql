-- Allowed application statuses (adds Withdrawn).
ALTER TABLE jobs
    ADD CONSTRAINT chk_jobs_applied_status
    CHECK (applied_status IN ('Wishlist', 'Applied', 'Interview', 'Offer', 'Rejected', 'Withdrawn'));

-- Company names are unique, ignoring case and surrounding spaces.
CREATE UNIQUE INDEX uq_company_name ON company (lower(btrim(company_name)));

-- Interviews and notes are deleted with their job. Companies with jobs cannot be
-- deleted: jobs.company_id keeps its default (restricting) foreign key.
ALTER TABLE interviews DROP CONSTRAINT interviews_job_id_fkey;
ALTER TABLE interviews
    ADD CONSTRAINT interviews_job_id_fkey FOREIGN KEY (job_id) REFERENCES jobs (id) ON DELETE CASCADE;

ALTER TABLE notes DROP CONSTRAINT notes_job_id_fkey;
ALTER TABLE notes
    ADD CONSTRAINT notes_job_id_fkey FOREIGN KEY (job_id) REFERENCES jobs (id) ON DELETE CASCADE;
