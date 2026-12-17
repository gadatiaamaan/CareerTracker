package com.gadatiaamaan.server.repository;

import com.gadatiaamaan.server.model.AppliedStatus;
import com.gadatiaamaan.server.model.Company;
import com.gadatiaamaan.server.model.Job;
import jakarta.persistence.criteria.Join;
import org.springframework.data.jpa.domain.Specification;

import java.util.Locale;

/** Composable filters for the All Jobs list. A null argument means "don't filter on this". */
public final class JobSpecifications {

    private JobSpecifications() {}

    public static Specification<Job> isArchived(boolean archived) {
        return (root, query, cb) -> cb.equal(root.get("archived"), archived);
    }

    /** Case-insensitive match on job title or company name. */
    public static Specification<Job> matchesSearch(String search) {
        if (search == null || search.isBlank()) return null;
        String pattern = "%" + escapeLike(search.trim().toLowerCase(Locale.ROOT)) + "%";
        return (root, query, cb) -> {
            Join<Job, Company> company = root.join("company");
            return cb.or(
                    cb.like(cb.lower(root.get("jobTitle")), pattern, '\\'),
                    cb.like(cb.lower(company.get("companyName")), pattern, '\\'));
        };
    }

    public static Specification<Job> hasStatus(AppliedStatus status) {
        if (status == null) return null;
        return (root, query, cb) -> cb.equal(root.get("appliedStatus"), status);
    }

    public static Specification<Job> belongsToCompany(Long companyId) {
        if (companyId == null) return null;
        return (root, query, cb) -> cb.equal(root.get("company").get("id"), companyId);
    }

    private static String escapeLike(String value) {
        return value.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
    }
}
