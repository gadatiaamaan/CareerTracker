package com.gadatiaamaan.server.repository;

import com.gadatiaamaan.server.model.AppliedStatus;
import com.gadatiaamaan.server.model.Job;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;

public interface JobRepository extends JpaRepository<Job, Long>, JpaSpecificationExecutor<Job> {

    /** Loads the company with each job so list pages avoid one extra query per row. */
    @Override
    @EntityGraph(attributePaths = "company")
    Page<Job> findAll(Specification<Job> spec, Pageable pageable);

    /** Candidates for URL matching; compared in code with {@code JobUrls}. */
    @EntityGraph(attributePaths = "company")
    List<Job> findByJobUrlIsNotNull();

    boolean existsByCompanyId(Long companyId);

    @Query("SELECT j.appliedStatus, COUNT(j) FROM Job j WHERE j.archived = false GROUP BY j.appliedStatus")
    List<Object[]> countByStatus();

    long countByArchivedTrue();

    /** Active Wishlist jobs whose deadline falls between {@code start} and {@code end}, inclusive. */
    @Query("SELECT j FROM Job j JOIN FETCH j.company WHERE j.archived = false AND j.appliedStatus = :status "
           + "AND j.deadline BETWEEN :start AND :end ORDER BY j.deadline ASC, j.id ASC")
    List<Job> findDeadlinesBetween(@Param("status") AppliedStatus status,
                                   @Param("start") LocalDate start, @Param("end") LocalDate end);

    /** Active Wishlist jobs whose deadline is before {@code today}. */
    @Query("SELECT j FROM Job j JOIN FETCH j.company WHERE j.archived = false AND j.appliedStatus = :status "
           + "AND j.deadline < :today ORDER BY j.deadline ASC, j.id ASC")
    List<Job> findDeadlinesBefore(@Param("status") AppliedStatus status, @Param("today") LocalDate today);

    /** Active jobs with a follow-up date on or before {@code today}, most overdue first. */
    @Query("SELECT j FROM Job j JOIN FETCH j.company WHERE j.archived = false AND j.followUpDate <= :today "
           + "ORDER BY j.followUpDate ASC, j.id ASC")
    List<Job> findFollowUpsDue(@Param("today") LocalDate today);

    /** Jobs applied to between {@code start} and {@code end}, inclusive, archived included. */
    long countByAppliedDateBetween(LocalDate start, LocalDate end);

    long countByAppliedDateIsNotNull();

    /** Jobs with an applied date that are, or ever were, in one of {@code statuses}. */
    @Query("SELECT COUNT(j) FROM Job j WHERE j.appliedDate IS NOT NULL AND (j.appliedStatus IN :statuses "
           + "OR EXISTS (SELECT 1 FROM StatusChange c WHERE c.job = j AND c.toStatus IN :statuses))")
    long countAppliedThatReached(@Param("statuses") Collection<AppliedStatus> statuses);

    /** Jobs that are, or ever were, in {@code status}, archived included. */
    @Query("SELECT COUNT(j) FROM Job j WHERE j.appliedStatus = :status "
           + "OR EXISTS (SELECT 1 FROM StatusChange c WHERE c.job = j AND c.toStatus = :status)")
    long countEverReached(@Param("status") AppliedStatus status);

    /** Jobs for the CSV export, oldest application first; jobs never applied to come last. */
    @Query("SELECT DISTINCT j FROM Job j JOIN FETCH j.company LEFT JOIN FETCH j.interviews "
           + "WHERE (:includeArchived = true OR j.archived = false) "
           + "AND (CAST(:from AS LocalDate) IS NULL OR j.appliedDate >= :from) "
           + "AND (CAST(:to AS LocalDate) IS NULL OR j.appliedDate <= :to) "
           + "ORDER BY j.appliedDate ASC NULLS LAST, j.createdAt ASC")
    List<Job> findForExport(@Param("from") LocalDate from, @Param("to") LocalDate to,
                            @Param("includeArchived") boolean includeArchived);
}
