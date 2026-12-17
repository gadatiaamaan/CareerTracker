package com.gadatiaamaan.server.dto;

import jakarta.validation.constraints.Size;

/** The edited tailored resume. Blank clears it. */
public record TailoredResumeRequest(@Size(max = 20000) String content) {
}
