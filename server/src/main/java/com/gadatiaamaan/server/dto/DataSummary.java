package com.gadatiaamaan.server.dto;

/**
 * What the tracker holds, for the Settings page and the dashboard's first-run and sample-data banners.
 *
 * @param hasSampleData whether any rows from "Load sample data" remain
 * @param empty         no jobs, companies, profile entries, or profile details
 */
public record DataSummary(long jobs, long sampleJobs, long companies, long interviews, long notes,
                          long profileEntries, boolean profile, boolean hasSampleData, boolean empty) {
}
