package com.gadatiaamaan.server.repository;

import com.gadatiaamaan.server.model.ProfileEntry;
import com.gadatiaamaan.server.model.ProfileSection;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;

public interface ProfileEntryRepository extends JpaRepository<ProfileEntry, Long> {

    /** All entries in resume order: by section (enum order), then position. */
    @Query("SELECT e FROM ProfileEntry e ORDER BY CASE e.section "
           + "WHEN com.gadatiaamaan.server.model.ProfileSection.EXPERIENCE THEN 0 "
           + "WHEN com.gadatiaamaan.server.model.ProfileSection.PROJECT THEN 1 "
           + "WHEN com.gadatiaamaan.server.model.ProfileSection.EDUCATION THEN 2 "
           + "WHEN com.gadatiaamaan.server.model.ProfileSection.CERTIFICATION THEN 3 "
           + "ELSE 4 END, e.position, e.id")
    List<ProfileEntry> findAllInResumeOrder();

    List<ProfileEntry> findBySectionOrderByPositionAscIdAsc(ProfileSection section);

    @Query("SELECT COALESCE(MAX(e.position), -1) FROM ProfileEntry e WHERE e.section = :section")
    int findMaxPosition(ProfileSection section);
}
