package com.gadatiaamaan.server.service;

import com.gadatiaamaan.server.model.Profile;
import com.gadatiaamaan.server.model.ProfileEntry;
import com.gadatiaamaan.server.model.ProfileSection;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class ResumeFormatterTest {

    @Test
    void formatsAResumeInSectionOrder() {
        Profile profile = new Profile();
        profile.setFullName("Ada Lovelace");
        profile.setHeadline("Engineer");
        profile.setLocation("London");
        profile.setEmail("ada@example.com");
        profile.setGithubUrl("https://www.github.com/ada/");

        ProfileEntry school = entry(ProfileSection.EDUCATION, "B.S. Mathematics", "State University",
                LocalDate.of(2014, 9, 1), LocalDate.of(2018, 5, 1), false);
        ProfileEntry job = entry(ProfileSection.EXPERIENCE, "Engineer", "Acme", LocalDate.of(2020, 3, 1), null, true);

        String resume = ResumeFormatter.format(profile, "Builds things.", List.of("Java", "SQL"), List.of(
                new ResumeFormatter.Item(school, List.of()),
                new ResumeFormatter.Item(job, List.of("Shipped it"))));

        assertThat(resume).isEqualTo("""
                # Ada Lovelace
                Engineer
                London · ada@example.com · github.com/ada

                ## Summary
                Builds things.

                ## Skills
                Java · SQL

                ## Experience
                ### Engineer — Acme
                Mar 2020 – Present
                - Shipped it

                ## Education
                ### B.S. Mathematics — State University
                Sep 2014 – May 2018
                """);
    }

    @Test
    void splitsDescriptionsIntoBullets() {
        assertThat(ResumeFormatter.bullets("- One\n\n• Two\r\n  * Three  \n")).containsExactly("One", "Two", "Three");
        assertThat(ResumeFormatter.bullets(null)).isEmpty();
    }

    private static ProfileEntry entry(ProfileSection section, String title, String org, LocalDate start,
                                      LocalDate end, boolean current) {
        ProfileEntry e = new ProfileEntry();
        e.setSection(section);
        e.setTitle(title);
        e.setOrganization(org);
        e.setStartDate(start);
        e.setEndDate(end);
        e.setCurrent(current);
        return e;
    }
}
