package com.gadatiaamaan.server.dto;

/** What "Remove sample data" deleted, and what is left. */
public record SampleRemovalResult(int jobsRemoved, int companiesRemoved, int profileEntriesRemoved,
                                  boolean profileRemoved, DataSummary data) {
}
