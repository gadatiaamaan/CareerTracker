package com.gadatiaamaan.server.service;

import com.gadatiaamaan.server.model.Job;
import com.gadatiaamaan.server.repository.JobRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.util.List;
import java.util.Objects;
import java.util.stream.Collectors;
import java.util.stream.Stream;

/**
 * Exports applications as CSV: a backup in a portable format, and a ready-made work-search log
 * (many unemployment programs ask for the date, employer, position, and how you applied).
 */
@Service
@Transactional(readOnly = true)
public class ExportService {

    static final List<String> COLUMNS = List.of(
            "Applied Date", "Company", "Job Title", "Status", "Source", "Job URL", "Salary Range",
            "Deadline", "Follow-up Date", "Interviews", "Archived", "Saved On");

    private final JobRepository jobRepository;

    public ExportService(JobRepository jobRepository) {
        this.jobRepository = jobRepository;
    }

    /**
     * @param from only jobs applied to on or after this date; null for no lower bound
     * @param to   only jobs applied to on or before this date; null for no upper bound
     */
    public String exportCsv(LocalDate from, LocalDate to, boolean includeArchived) {
        if (from != null && to != null && to.isBefore(from)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "to: cannot be before from");
        }
        List<Job> jobs = jobRepository.findForExport(from, to, includeArchived);
        StringBuilder csv = new StringBuilder(row(COLUMNS.stream()));
        for (Job job : jobs) {
            csv.append(row(Stream.of(
                    text(job.getAppliedDate()), job.getCompany().getCompanyName(), job.getJobTitle(),
                    job.getAppliedStatus().name(), job.getJobSource(), job.getJobUrl(), job.getSalaryRange(),
                    text(job.getDeadline()), text(job.getFollowUpDate()),
                    String.valueOf(job.getInterviews().size()), job.isArchived() ? "Yes" : "No",
                    text(job.getCreatedAt() == null ? null : job.getCreatedAt().toLocalDate()))));
        }
        return csv.toString();
    }

    private static String row(Stream<String> values) {
        return values.map(ExportService::escape).collect(Collectors.joining(",")) + "\r\n";
    }

    /**
     * Quotes the value when needed, and neutralizes text a spreadsheet would run as a formula
     * (a leading {@code = + - @}, tab, or carriage return) by prefixing an apostrophe.
     */
    static String escape(String value) {
        String v = Objects.requireNonNullElse(value, "");
        if (!v.isEmpty() && "=+-@\t\r".indexOf(v.charAt(0)) >= 0) {
            v = "'" + v;
        }
        if (v.contains(",") || v.contains("\"") || v.contains("\n") || v.contains("\r")) {
            v = "\"" + v.replace("\"", "\"\"") + "\"";
        }
        return v;
    }

    private static String text(LocalDate date) {
        return date == null ? "" : date.toString();
    }
}
