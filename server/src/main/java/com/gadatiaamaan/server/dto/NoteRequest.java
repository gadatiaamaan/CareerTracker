package com.gadatiaamaan.server.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public class NoteRequest {

    @NotBlank
    @Size(max = 5000)
    private String note;

    public String getNote() { return note; }
    public void setNote(String note) { this.note = note; }
}
