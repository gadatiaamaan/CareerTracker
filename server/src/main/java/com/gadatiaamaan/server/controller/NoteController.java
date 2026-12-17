package com.gadatiaamaan.server.controller;

import com.gadatiaamaan.server.dto.NoteRequest;
import com.gadatiaamaan.server.dto.NoteResponse;
import com.gadatiaamaan.server.service.NoteService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

/** Running log of notes attached to a job. Notes are read through {@code GET /api/jobs/{id}}. */
@RestController
@RequestMapping("/api/jobs/{jobId}/notes")
public class NoteController {

    private final NoteService noteService;

    public NoteController(NoteService noteService) {
        this.noteService = noteService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public NoteResponse addNote(@PathVariable Long jobId, @Valid @RequestBody NoteRequest request) {
        return noteService.addNote(jobId, request);
    }

    @PutMapping("/{noteId}")
    public NoteResponse updateNote(@PathVariable Long jobId, @PathVariable Long noteId,
                                   @Valid @RequestBody NoteRequest request) {
        return noteService.updateNote(jobId, noteId, request);
    }

    @DeleteMapping("/{noteId}")
    public ResponseEntity<Void> deleteNote(@PathVariable Long jobId, @PathVariable Long noteId) {
        noteService.deleteNote(jobId, noteId);
        return ResponseEntity.noContent().build();
    }
}
