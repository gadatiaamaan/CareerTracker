-- The user's career profile, used to tailor resumes and cover letters.
-- CareerTracker is single-user, so the profile is a single row (id = 1).
CREATE TABLE profile (
    id           BIGINT PRIMARY KEY DEFAULT 1,
    full_name    VARCHAR(255),
    headline     VARCHAR(255),
    email        VARCHAR(255),
    phone        VARCHAR(50),
    location     VARCHAR(255),
    linkedin_url VARCHAR(2048),
    github_url   VARCHAR(2048),
    website_url  VARCHAR(2048),
    summary      TEXT,
    skills       TEXT[]    NOT NULL DEFAULT '{}',
    weekly_goal  INTEGER   NOT NULL DEFAULT 10,
    updated_at   TIMESTAMP NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_profile_single_row CHECK (id = 1),
    CONSTRAINT chk_profile_weekly_goal CHECK (weekly_goal BETWEEN 0 AND 100)
);

-- Experience, education, projects, volunteering, and certifications.
CREATE TABLE profile_entries (
    id           BIGSERIAL PRIMARY KEY,
    section      VARCHAR(30)  NOT NULL,
    title        VARCHAR(255) NOT NULL,
    organization VARCHAR(255),
    location     VARCHAR(255),
    start_date   DATE,
    end_date     DATE,
    is_current   BOOLEAN      NOT NULL DEFAULT FALSE,
    description  TEXT,
    url          VARCHAR(2048),
    position     INTEGER      NOT NULL DEFAULT 0,
    CONSTRAINT chk_profile_entries_section
        CHECK (section IN ('EXPERIENCE', 'EDUCATION', 'PROJECT', 'VOLUNTEER', 'CERTIFICATION'))
);

CREATE INDEX idx_profile_entries_section_position ON profile_entries (section, position);
