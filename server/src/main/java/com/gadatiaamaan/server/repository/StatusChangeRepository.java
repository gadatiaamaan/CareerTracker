package com.gadatiaamaan.server.repository;

import com.gadatiaamaan.server.model.StatusChange;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface StatusChangeRepository extends JpaRepository<StatusChange, Long> {

    List<StatusChange> findByJobIdOrderByChangedAtAscIdAsc(Long jobId);
}
