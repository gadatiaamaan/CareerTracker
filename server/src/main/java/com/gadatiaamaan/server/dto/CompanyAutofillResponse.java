package com.gadatiaamaan.server.dto;

/** Company details read from its website, to prefill the Add Company form. */
public record CompanyAutofillResponse(String companyName, String about) {
}
