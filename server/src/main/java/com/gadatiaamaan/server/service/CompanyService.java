package com.gadatiaamaan.server.service;

import com.gadatiaamaan.server.dto.CompanyRequest;
import com.gadatiaamaan.server.dto.CompanyResponse;
import com.gadatiaamaan.server.model.Company;
import com.gadatiaamaan.server.repository.CompanyRepository;
import com.gadatiaamaan.server.repository.JobRepository;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
@Transactional
public class CompanyService {

    private final CompanyRepository companyRepository;
    private final JobRepository jobRepository;

    public CompanyService(CompanyRepository companyRepository, JobRepository jobRepository) {
        this.companyRepository = companyRepository;
        this.jobRepository = jobRepository;
    }

    @Transactional(readOnly = true)
    public List<CompanyResponse> getAllCompanies() {
        return companyRepository.findAll(Sort.by("companyName")).stream().map(CompanyResponse::from).toList();
    }

    @Transactional(readOnly = true)
    public CompanyResponse getCompany(Long id) {
        return CompanyResponse.from(findById(id));
    }

    public CompanyResponse createCompany(CompanyRequest request) {
        requireUniqueName(request.getCompanyName(), null);
        Company company = new Company();
        applyRequest(company, request);
        return CompanyResponse.from(companyRepository.save(company));
    }

    public CompanyResponse updateCompany(Long id, CompanyRequest request) {
        Company company = findById(id);
        requireUniqueName(request.getCompanyName(), id);
        applyRequest(company, request);
        return CompanyResponse.from(company);
    }

    /** Only a company with no jobs (active or archived) can be deleted. */
    public void deleteCompany(Long id) {
        Company company = findById(id);
        if (jobRepository.existsByCompanyId(id)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "This company still has job applications. Delete or move them first.");
        }
        companyRepository.delete(company);
    }

    /** Company names are unique, ignoring case and surrounding spaces. */
    private void requireUniqueName(String name, Long currentId) {
        companyRepository.findByNameIgnoringCase(name)
                .filter(existing -> !existing.getId().equals(currentId))
                .ifPresent(existing -> {
                    throw new ResponseStatusException(HttpStatus.CONFLICT,
                            "A company named \"" + existing.getCompanyName() + "\" already exists");
                });
    }

    private Company findById(Long id) {
        return companyRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Company not found"));
    }

    private void applyRequest(Company company, CompanyRequest request) {
        company.setCompanyName(request.getCompanyName().trim());
        company.setAbout(request.getAbout());
    }
}
