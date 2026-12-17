package com.gadatiaamaan.server.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** Pasted text, such as a job posting or a resume. */
public record TextRequest(@NotBlank @Size(max = 50000) String text) {
}
