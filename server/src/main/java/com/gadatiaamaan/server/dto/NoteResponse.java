package com.gadatiaamaan.server.dto;

import com.gadatiaamaan.server.model.Note;

import java.time.LocalDateTime;

public class NoteResponse {

    private Long id;
    private String note;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;

    public static NoteResponse from(Note note) {
        NoteResponse response = new NoteResponse();
        response.id = note.getId();
        response.note = note.getNote();
        response.createdAt = note.getCreatedAt();
        response.updatedAt = note.getUpdatedAt();
        return response;
    }

    public Long getId() { return id; }
    public String getNote() { return note; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public LocalDateTime getUpdatedAt() { return updatedAt; }
}
