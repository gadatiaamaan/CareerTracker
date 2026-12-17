package com.gadatiaamaan.server.service;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class JobUrlsTest {

    @Test
    void ignoresHostCaseFragmentTrailingSlashAndTrackingParams() {
        assertThat(JobUrls.sameJob(
                "https://Jobs.Example.com/view/123/?utm_source=x&trk=y&gclid=z#apply",
                "https://jobs.example.com/view/123")).isTrue();
    }

    @Test
    void keepsOtherQueryParameters() {
        assertThat(JobUrls.sameJob("https://example.com/jobs?jobId=1", "https://example.com/jobs?jobId=2")).isFalse();
        assertThat(JobUrls.normalize("https://example.com/jobs?trackingId=a&jobId=7&refId=b"))
                .isEqualTo("https://example.com/jobs?jobId=7");
    }

    @Test
    void pathCaseMatters() {
        assertThat(JobUrls.sameJob("https://example.com/Job/ABC", "https://example.com/job/abc")).isFalse();
    }

    @Test
    void blankUrlsNeverMatch() {
        assertThat(JobUrls.normalize("  ")).isNull();
        assertThat(JobUrls.sameJob(null, null)).isFalse();
    }
}
