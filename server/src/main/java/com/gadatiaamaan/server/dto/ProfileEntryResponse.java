package com.gadatiaamaan.server.dto;

import com.gadatiaamaan.server.model.ProfileEntry;
import com.gadatiaamaan.server.model.ProfileSection;

import java.time.LocalDate;

public record ProfileEntryResponse(
        Long id,
        ProfileSection section,
        String title,
        String organization,
        String location,
        LocalDate startDate,
        LocalDate endDate,
        boolean current,
        String description,
        String url,
        int position) {

    public static ProfileEntryResponse from(ProfileEntry entry) {
        return new ProfileEntryResponse(entry.getId(), entry.getSection(), entry.getTitle(), entry.getOrganization(),
                entry.getLocation(), entry.getStartDate(), entry.getEndDate(), entry.isCurrent(),
                entry.getDescription(), entry.getUrl(), entry.getPosition());
    }
}
