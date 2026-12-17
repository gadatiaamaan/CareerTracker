package com.gadatiaamaan.server.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;

/** Deleting everything must be confirmed by typing DELETE, so a stray request can't wipe the tracker. */
public record DeleteAllDataRequest(
        @NotNull(message = "Type DELETE to confirm")
        @Pattern(regexp = "DELETE", message = "Type DELETE to confirm")
        String confirm) {
}
