package com.gadatiaamaan.server.repository;

import com.gadatiaamaan.server.model.Company;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface CompanyRepository extends JpaRepository<Company, Long> {

    /** Finds a company by name, ignoring case and surrounding spaces. */
    @Query("SELECT c FROM Company c WHERE LOWER(TRIM(c.companyName)) = LOWER(TRIM(:name))")
    Optional<Company> findByNameIgnoringCase(@Param("name") String name);
}
