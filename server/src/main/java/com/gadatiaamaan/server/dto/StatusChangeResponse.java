package com.gadatiaamaan.server.dto;

import com.gadatiaamaan.server.model.StatusChange;

import java.time.LocalDateTime;

public record StatusChangeResponse(Long id, String fromStatus, String toStatus, LocalDateTime changedAt) {

    public static StatusChangeResponse from(StatusChange change) {
        return new StatusChangeResponse(change.getId(),
                change.getFromStatus() == null ? null : change.getFromStatus().name(),
                change.getToStatus().name(),
                change.getChangedAt());
    }
}
