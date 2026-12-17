package com.gadatiaamaan.server.sample;

import com.gadatiaamaan.server.dto.DataSummary;
import com.gadatiaamaan.server.dto.SampleRemovalResult;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/**
 * Loading, removing, and wiping data, so the app can be tried with sample data and then used for real.
 *
 * <ul>
 *   <li>Sample data can be loaded only into an empty tracker, so it never mixes with real data on load.</li>
 *   <li>Removing sample data deletes only rows flagged {@code sample}. A sample company keeps existing (and stops
 *       being sample data) if the user added a job to it; an edited sample profile already belongs to the user.</li>
 *   <li>Deleting all data empties every table. Afterwards the {@code demo} profile does not reload sample data on
 *       restart, because the "sample data loaded" marker is kept.</li>
 * </ul>
 */
@Service
public class DataService {

    private static final Logger log = LoggerFactory.getLogger(DataService.class);
    static final String SAMPLE_LOADED_KEY = "sample_data_loaded_at";
    private static final String ALL_TABLES = "status_changes, notes, interviews, jobs, company, profile_entries, profile";

    private final JdbcTemplate jdbc;
    private final SampleData sampleData;

    public DataService(JdbcTemplate jdbc, SampleData sampleData) {
        this.jdbc = jdbc;
        this.sampleData = sampleData;
    }

    @Transactional(readOnly = true)
    public DataSummary summary() {
        long jobs = count("SELECT COUNT(*) FROM jobs");
        long companies = count("SELECT COUNT(*) FROM company");
        long interviews = count("SELECT COUNT(*) FROM interviews");
        long notes = count("SELECT COUNT(*) FROM notes");
        long entries = count("SELECT COUNT(*) FROM profile_entries");
        boolean profile = profileHasContent();
        long sampleRows = count("""
                SELECT (SELECT COUNT(*) FROM jobs WHERE sample) + (SELECT COUNT(*) FROM company WHERE sample)
                     + (SELECT COUNT(*) FROM profile_entries WHERE sample) + (SELECT COUNT(*) FROM profile WHERE sample)""");
        long sampleJobs = count("SELECT COUNT(*) FROM jobs WHERE sample");
        return new DataSummary(jobs, sampleJobs, companies, interviews, notes, entries, profile,
                sampleRows > 0, jobs == 0 && companies == 0 && entries == 0 && !profile);
    }

    /** Loads the sample job search into an empty tracker. */
    @Transactional
    public DataSummary loadSampleData() {
        if (!summary().empty()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Sample data can only be loaded into an empty tracker. Delete all data first, or keep using your own.");
        }
        sampleData.load();
        markSampleLoaded();
        log.info("Sample data loaded.");
        return summary();
    }

    /** Deletes only sample rows. Interviews, notes, and status history go with their sample jobs. */
    @Transactional
    public SampleRemovalResult removeSampleData() {
        int jobs = jdbc.update("DELETE FROM jobs WHERE sample");
        // A sample company the user added a job to is theirs now.
        jdbc.update("UPDATE company SET sample = FALSE WHERE sample AND EXISTS (SELECT 1 FROM jobs j WHERE j.company_id = company.id)");
        int companies = jdbc.update("DELETE FROM company WHERE sample");
        int entries = jdbc.update("DELETE FROM profile_entries WHERE sample");
        boolean profile = jdbc.update("DELETE FROM profile WHERE sample") > 0;
        log.info("Sample data removed: {} jobs, {} companies, {} profile entries.", jobs, companies, entries);
        return new SampleRemovalResult(jobs, companies, entries, profile, summary());
    }

    /** Empties every table, for starting fresh with your own search. Application settings are kept. */
    @Transactional
    public DataSummary deleteAllData() {
        jdbc.execute("TRUNCATE " + ALL_TABLES + " RESTART IDENTITY");
        log.info("All data deleted.");
        return summary();
    }

    /** Wipes everything and reloads the sample data. Used by the public demo's scheduled reset. */
    @Transactional
    public void resetToSampleData() {
        jdbc.execute("TRUNCATE " + ALL_TABLES + " RESTART IDENTITY");
        sampleData.load();
        markSampleLoaded();
    }

    /** Whether sample data was ever loaded into this database (it may have been deleted since). */
    @Transactional(readOnly = true)
    public boolean sampleDataEverLoaded() {
        return count("SELECT COUNT(*) FROM app_settings WHERE setting_key = '" + SAMPLE_LOADED_KEY + "'") > 0;
    }

    private void markSampleLoaded() {
        jdbc.update("""
                INSERT INTO app_settings (setting_key, setting_value) VALUES (?, NOW()::text)
                ON CONFLICT (setting_key) DO UPDATE SET setting_value = EXCLUDED.setting_value, updated_at = NOW()""",
                SAMPLE_LOADED_KEY);
    }

    private boolean profileHasContent() {
        return count("""
                SELECT COUNT(*) FROM profile WHERE COALESCE(full_name, headline, email, phone, location, linkedin_url,
                       github_url, website_url, summary) IS NOT NULL OR cardinality(skills) > 0""") > 0;
    }

    private long count(String sql) {
        Long n = jdbc.queryForObject(sql, Long.class);
        return n == null ? 0 : n;
    }
}
