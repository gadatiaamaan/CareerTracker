package com.gadatiaamaan.server.service;

import com.gadatiaamaan.server.dto.NoteRequest;
import com.gadatiaamaan.server.dto.NoteResponse;
import com.gadatiaamaan.server.model.Job;
import com.gadatiaamaan.server.model.Note;
import com.gadatiaamaan.server.repository.JobRepository;
import com.gadatiaamaan.server.repository.NoteRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Clock;
import java.time.LocalDateTime;

@Service
@Transactional
public class NoteService {

    private final NoteRepository noteRepository;
    private final JobRepository jobRepository;
    private final Clock clock;

    public NoteService(NoteRepository noteRepository, JobRepository jobRepository, Clock clock) {
        this.noteRepository = noteRepository;
        this.jobRepository = jobRepository;
        this.clock = clock;
    }

    public NoteResponse addNote(Long jobId, NoteRequest request) {
        Job job = jobRepository.findById(jobId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Job not found"));
        Note note = new Note();
        note.setNote(request.getNote().trim());
        note.setJob(job);
        return NoteResponse.from(noteRepository.saveAndFlush(note));
    }

    public NoteResponse updateNote(Long jobId, Long noteId, NoteRequest request) {
        Note note = findNote(jobId, noteId);
        note.setNote(request.getNote().trim());
        note.setUpdatedAt(LocalDateTime.now(clock));
        return NoteResponse.from(noteRepository.saveAndFlush(note));
    }

    public void deleteNote(Long jobId, Long noteId) {
        noteRepository.delete(findNote(jobId, noteId));
    }

    private Note findNote(Long jobId, Long noteId) {
        return noteRepository.findByIdAndJobId(noteId, jobId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Note not found"));
    }
}
