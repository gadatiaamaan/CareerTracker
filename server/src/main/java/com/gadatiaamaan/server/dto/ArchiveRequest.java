package com.gadatiaamaan.server.dto;

import jakarta.validation.constraints.NotNull;

public class ArchiveRequest {

    @NotNull
    private Boolean archived;

    public Boolean getArchived() { return archived; }
    public void setArchived(Boolean archived) { this.archived = archived; }
}
