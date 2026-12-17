package com.gadatiaamaan.server.controller;

import com.gadatiaamaan.server.dto.AutofillRequest;
import com.gadatiaamaan.server.dto.CompanyAutofillResponse;
import com.gadatiaamaan.server.service.AutofillService;
import com.gadatiaamaan.server.dto.CompanyRequest;
import com.gadatiaamaan.server.dto.CompanyResponse;
import com.gadatiaamaan.server.service.CompanyService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/companies")
public class CompanyController {

    private final CompanyService companyService;
    private final AutofillService autofillService;

    public CompanyController(CompanyService companyService, AutofillService autofillService) {
        this.companyService = companyService;
        this.autofillService = autofillService;
    }

    @GetMapping
    public List<CompanyResponse> getAllCompanies() {
        return companyService.getAllCompanies();
    }

    @GetMapping("/{id}")
    public CompanyResponse getCompany(@PathVariable Long id) {
        return companyService.getCompany(id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public CompanyResponse createCompany(@Valid @RequestBody CompanyRequest request) {
        return companyService.createCompany(request);
    }

    @PutMapping("/{id}")
    public CompanyResponse updateCompany(@PathVariable Long id, @Valid @RequestBody CompanyRequest request) {
        return companyService.updateCompany(id, request);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteCompany(@PathVariable Long id) {
        companyService.deleteCompany(id);
        return ResponseEntity.noContent().build();
    }

    /** Reads a company's website to prefill the Add Company form. Nothing is saved. */
    @PostMapping("/autofill")
    public CompanyAutofillResponse autofill(@Valid @RequestBody AutofillRequest request) {
        return autofillService.companyFromUrl(request.getUrl());
    }
}
