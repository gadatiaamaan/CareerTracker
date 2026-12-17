package com.gadatiaamaan.server.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public class AutofillRequest {

    @NotBlank
    @Size(max = 2048)
    @Pattern(regexp = "(?i)^https?://\\S+$", message = "must be a valid http or https URL")
    private String url;

    public String getUrl() { return url; }
    public void setUrl(String url) { this.url = url; }
}
