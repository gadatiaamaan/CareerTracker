package com.gadatiaamaan.server.repository;

import com.gadatiaamaan.server.model.Note;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface NoteRepository extends JpaRepository<Note, Long> {

    Optional<Note> findByIdAndJobId(Long id, Long jobId);
}
