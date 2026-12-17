package com.gadatiaamaan.server.sample;

import com.gadatiaamaan.server.model.AppliedStatus;
import com.gadatiaamaan.server.model.Company;
import com.gadatiaamaan.server.model.FitAnalysis;
import com.gadatiaamaan.server.model.Interview;
import com.gadatiaamaan.server.model.Job;
import com.gadatiaamaan.server.model.Note;
import com.gadatiaamaan.server.model.Profile;
import com.gadatiaamaan.server.model.ProfileEntry;
import com.gadatiaamaan.server.model.ProfileSection;
import com.gadatiaamaan.server.model.StatusChange;
import com.gadatiaamaan.server.repository.CompanyRepository;
import com.gadatiaamaan.server.repository.JobRepository;
import com.gadatiaamaan.server.repository.ProfileEntryRepository;
import com.gadatiaamaan.server.repository.ProfileRepository;
import com.gadatiaamaan.server.service.ResumeFormatter;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Stream;

import static com.gadatiaamaan.server.model.AppliedStatus.Applied;
import static com.gadatiaamaan.server.model.AppliedStatus.Offer;
import static com.gadatiaamaan.server.model.AppliedStatus.Rejected;
import static com.gadatiaamaan.server.model.AppliedStatus.Wishlist;
import static com.gadatiaamaan.server.model.AppliedStatus.Withdrawn;

/**
 * Builds the sample job search: "Morgan Ellis", a full-stack engineer in Denver who was recently laid off.
 * Every person, company, and posting is invented, and every row is flagged {@code sample} so it can be removed
 * on its own. Dates are relative to today, so the dashboard always has something in every section.
 *
 * <p>The data is chosen so each feature has something to show (see TESTING.md): every status, upcoming and
 * overdue deadlines, follow-ups due today and overdue, interviews past, today, this week, and later, high, middle,
 * and low fit scores, a job with no description, a tailored resume, cover letters, an edited note, a duplicate
 * posting URL, archived jobs, more than one page of jobs, a company name with {@code %} in it, and a company with
 * no jobs that can be deleted.
 */
@Component
public class SampleData {

    private final CompanyRepository companyRepository;
    private final JobRepository jobRepository;
    private final ProfileRepository profileRepository;
    private final ProfileEntryRepository entryRepository;
    private final JdbcTemplate jdbc;
    private final Clock clock;

    private LocalDate today;
    private final Map<Note, Integer> noteAges = new HashMap<>();

    public SampleData(CompanyRepository companyRepository, JobRepository jobRepository,
                      ProfileRepository profileRepository, ProfileEntryRepository entryRepository,
                      JdbcTemplate jdbc, Clock clock) {
        this.companyRepository = companyRepository;
        this.jobRepository = jobRepository;
        this.profileRepository = profileRepository;
        this.entryRepository = entryRepository;
        this.jdbc = jdbc;
        this.clock = clock;
    }

    /** Saves the sample data. The caller checks that the tracker is empty and owns the transaction. */
    void load() {
        today = LocalDate.now(clock);
        noteAges.clear();
        Profile profile = profile();
        List<ProfileEntry> entries = profileEntries();
        Map<String, Company> companies = companies();
        jobs(companies, profile, entries);
    }

    // ── Profile ──────────────────────────────────────────────────────────────

    private Profile profile() {
        Profile p = new Profile();
        p.setSample(true);
        p.setFullName("Morgan Ellis");
        p.setHeadline("Full-Stack Engineer · React, TypeScript, Node.js, accessible product UI");
        p.setEmail("morgan.ellis@example.com");
        p.setPhone("(555) 010-4417");
        p.setLocation("Denver, CO");
        p.setWebsiteUrl("https://morganellis.example.com");
        p.setSummary("Full-stack engineer with 7 years of experience shipping React and TypeScript products on "
                + "Node.js and PostgreSQL, most recently in health tech and public transit. I care about fast, "
                + "accessible interfaces, well-tested APIs, and making complicated workflows feel simple.");
        p.setSkills(List.of("TypeScript", "React", "Node.js", "PostgreSQL", "GraphQL", "Next.js", "Python",
                "Tailwind CSS", "Playwright", "Jest", "REST APIs", "Docker", "AWS", "CI/CD", "Accessibility (WCAG)",
                "Figma"));
        p.setWeeklyGoal(6);
        return profileRepository.save(p);
    }

    private List<ProfileEntry> profileEntries() {
        LocalDate laidOff = today.minusMonths(1).withDayOfMonth(1);
        List<ProfileEntry> entries = new ArrayList<>();
        entries.add(entry(ProfileSection.EXPERIENCE, 0, "Full-Stack Engineer", "Tallgrass Health Analytics", "Denver, CO",
                LocalDate.of(2022, 4, 1), laidOff, false, """
                Built a patient-scheduling web app in React and TypeScript used by 40 clinics, cutting no-shows by 18%
                Designed GraphQL APIs on Node.js and PostgreSQL serving 2M requests a day with p95 latency under 120 ms
                Added Playwright end-to-end tests to CI, roughly halving production regressions in two quarters
                Led WCAG 2.1 AA accessibility fixes across 60 screens and trained the team on screen-reader testing""", null));
        entries.add(entry(ProfileSection.EXPERIENCE, 1, "Software Engineer", "Larimer Transit Authority", "Denver, CO",
                LocalDate.of(2019, 7, 1), LocalDate.of(2022, 3, 1), false, """
                Shipped a real-time bus tracker in React with WebSockets, used by 90,000 riders a month
                Migrated the legacy PHP fare portal to Node.js and TypeScript with no downtime
                Automated transit-schedule feed validation in Python, catching errors before they reached riders""", null));
        entries.add(entry(ProfileSection.EXPERIENCE, 2, "Web Developer Intern", "Pinewick Studio", "Boulder, CO",
                LocalDate.of(2018, 5, 1), LocalDate.of(2018, 8, 1), false, """
                Built accessible, responsive websites for six local nonprofits""", null));
        entries.add(entry(ProfileSection.PROJECT, 0, "Trailcast", null, null,
                LocalDate.of(2024, 2, 1), null, true, """
                Progressive web app that forecasts trail conditions from weather and elevation data
                Built with Next.js, a Python API, and PostGIS; about 2,400 monthly users""",
                "https://trailcast.example.com"));
        entries.add(entry(ProfileSection.PROJECT, 1, "a11y-check-action", null, null,
                LocalDate.of(2023, 6, 1), LocalDate.of(2023, 10, 1), false, """
                Open-source GitHub Action that runs automated accessibility checks on every pull request
                Used by 30+ repositories; reports issues as inline review comments""", null));
        entries.add(entry(ProfileSection.EDUCATION, 0, "B.S. Information Science", "Rockridge State University", "Greeley, CO",
                LocalDate.of(2015, 8, 1), LocalDate.of(2019, 5, 1), false,
                "Capstone: accessibility audit tool for transit websites, built with React", null));
        entries.add(entry(ProfileSection.CERTIFICATION, 0, "Certified Professional in Accessibility Core Competencies (CPACC)",
                "International Association of Accessibility Professionals", null, LocalDate.of(2023, 9, 1), null, false, null, null));
        entries.add(entry(ProfileSection.CERTIFICATION, 1, "AWS Certified Cloud Practitioner", "Amazon Web Services", null,
                LocalDate.of(2024, 3, 1), null, false, null, null));
        entries.add(entry(ProfileSection.VOLUNTEER, 0, "Workshop Lead", "Code Bridge Denver", "Denver, CO",
                LocalDate.of(2021, 1, 1), null, true,
                "Teach a monthly JavaScript workshop for adults changing careers into tech", null));
        return entryRepository.saveAll(entries);
    }

    private static ProfileEntry entry(ProfileSection section, int position, String title, String organization,
                                      String location, LocalDate start, LocalDate end, boolean current,
                                      String description, String url) {
        ProfileEntry e = new ProfileEntry();
        e.setSample(true);
        e.setSection(section);
        e.setPosition(position);
        e.setTitle(title);
        e.setOrganization(organization);
        e.setLocation(location);
        e.setStartDate(start);
        e.setEndDate(end);
        e.setCurrent(current);
        e.setDescription(description == null ? null : description.strip());
        e.setUrl(url);
        return e;
    }

    // ── Companies ────────────────────────────────────────────────────────────

    private Map<String, Company> companies() {
        String[][] rows = {
                {"Fernwood Health", "Patient-engagement platform for community clinics. Series B, about 150 people, remote-first. Recruiter: Alana."},
                {"Lattice Lane", "Design-collaboration tools. Known for a strong design-systems team. Hybrid in Denver."},
                {"Kitebird Learning", "K–12 tutoring marketplace. Small product team; stack is TypeScript, React, and Node.js."},
                {"Juniper Ridge Outdoors", "Outdoor-gear retailer rebuilding its online store. Great employee discount."},
                {"Aurora Grid Energy", "Energy-usage analytics for utilities. Lots of data visualization work."},
                {"Saltbox Media", "Local-news publisher. Mission-driven, slower hiring process."},
                {"Pebblestone Insurance", "Digital-first renters insurance. Two postings for the same role over time."},
                {"Sundial Payments", "Invoicing and payments for freelancers. Fast-growing, on-call rotation."},
                {"Ironleaf Security", "Browser-security products. Values security fundamentals in frontend roles."},
                {"100% Remote Labs", "Fully remote agency building web apps for nonprofits."},
                {"Northstar Freightworks", "Route-planning software for regional freight carriers."},
                {"Meadowlark Games", "Indie game studio. The web platform team runs accounts, store, and community."},
                {"Copperhill Civic Tech", "Builds accessible government services. Accessibility is a core hiring criterion."},
                {"Bramble Bank", "Digital bank for small businesses. Offer received; strong benefits."},
                {"Fjordline Travel", "Trip-planning app. Interviewed for a frontend role."},
                {"Glassbeam Robotics", "Lab automation robots. Internal tools team."},
                {"Quarry Hill Ventures", "Pre-seed startup in logistics. Founding-engineer role."},
                {"Wren Analytics", "Product analytics startup. On the watch list; no openings yet."},
        };
        Map<String, Company> companies = new HashMap<>();
        for (String[] row : rows) {
            Company c = new Company();
            c.setSample(true);
            c.setCompanyName(row[0]);
            c.setAbout(row[1]);
            companies.put(row[0], companyRepository.save(c));
        }
        return companies;
    }

    // ── Jobs ─────────────────────────────────────────────────────────────────

    private void jobs(Map<String, Company> c, Profile profile, List<ProfileEntry> entries) {
        // Wishlist: deadlines today, in 2, 3 (the last day that counts as upcoming), and 5 days, one overdue,
        // and one with no description or deadline.
        Job lattice = job(c.get("Lattice Lane"), "Senior Frontend Engineer, Design Systems", "LinkedIn",
                "$150,000 – $175,000", posting("Senior Frontend Engineer, Design Systems", "Lattice Lane",
                        "own the component library used by every product team",
                        List.of("Build and document accessible React components", "Partner with designers on tokens and theming",
                                "Improve bundle size and rendering performance"),
                        List.of("5+ years building production React apps", "Deep TypeScript knowledge", "Experience with WCAG"),
                        List.of("Storybook", "Experience leading a design-system migration"), "$150,000 – $175,000"),
                null, 0, List.of(step(Wishlist, 5)));
        lattice.setFitAnalysis(fit(88, "Strong match: your accessibility work and React depth line up with this design-systems role.",
                List.of("React", "TypeScript", "Accessibility (WCAG)", "Figma", "Jest"), List.of("Storybook"),
                List.of("Led WCAG 2.1 AA fixes across 60 screens", "Seven years of production React and TypeScript"),
                List.of("No component-library ownership listed", "Storybook is not on your profile"),
                List.of("Lead with the accessibility remediation at Tallgrass", "Mention the a11y-check-action project"), 2));

        job(c.get("Kitebird Learning"), "Full-Stack Engineer", "Wellfound", "$125,000 – $145,000",
                posting("Full-Stack Engineer", "Kitebird Learning", "build the tools tutors and families use every day",
                        List.of("Ship features across React, Node.js, and PostgreSQL", "Design REST and GraphQL APIs",
                                "Talk to tutors and turn feedback into improvements"),
                        List.of("3+ years of full-stack TypeScript", "Experience with PostgreSQL"),
                        List.of("Edtech experience", "Next.js"), "$125,000 – $145,000"),
                null, 2, List.of(step(Wishlist, 3)));

        job(c.get("Juniper Ridge Outdoors"), "Software Engineer, E-commerce", "Company site", "$120,000 – $140,000",
                posting("Software Engineer, E-commerce", "Juniper Ridge Outdoors", "rebuild our online store on a modern stack",
                        List.of("Build product, cart, and checkout pages in Next.js", "Improve Core Web Vitals",
                                "Integrate with payment and inventory APIs"),
                        List.of("Experience with React or Next.js", "Comfort with REST APIs"),
                        List.of("Headless commerce", "A/B testing"), "$120,000 – $140,000"),
                null, 3, List.of(step(Wishlist, 2)));

        Job aurora = job(c.get("Aurora Grid Energy"), "Frontend Engineer, Data Visualization", "Built In Colorado",
                "$130,000 – $150,000", posting("Frontend Engineer, Data Visualization", "Aurora Grid Energy",
                        "turn energy-usage data into charts utilities can act on",
                        List.of("Build interactive charts and dashboards", "Work with D3 and React", "Make large datasets fast in the browser"),
                        List.of("Experience with D3 or a similar charting library", "Strong React and TypeScript"),
                        List.of("Energy or utilities domain", "WebGL"), "$130,000 – $150,000"),
                null, 5, List.of(step(Wishlist, 1)));
        note(aurora, "Ask about the data-viz team size. Portfolio should include the Trailcast maps.", 1);

        job(c.get("Saltbox Media"), "React Developer", "Indeed", "$105,000 – $120,000",
                posting("React Developer", "Saltbox Media", "build the reading experience for our newsrooms",
                        List.of("Build fast, accessible article pages", "Maintain the CMS editor in React"),
                        List.of("2+ years with React", "Care for accessibility and performance"),
                        List.of("Newsroom or publishing experience"), "$105,000 – $120,000"),
                null, -1, List.of(step(Wishlist, 9)));

        Job pebblestone = job(c.get("Pebblestone Insurance"), "Software Engineer II", "LinkedIn", null, null,
                null, null, List.of(step(Wishlist, 0)));
        pebblestone.setJobUrl("https://careers.pebblestone.example/jobs/4821");

        // Applied: one today, one yesterday, follow-ups overdue, due today, and upcoming.
        Job fernwood = job(c.get("Fernwood Health"), "Senior Full-Stack Engineer", "Referral", "$155,000 – $180,000",
                posting("Senior Full-Stack Engineer", "Fernwood Health", "help community clinics keep patients on track with their care",
                        List.of("Build patient and clinic-staff features in React and TypeScript", "Design GraphQL APIs on Node.js",
                                "Own reliability and observability for your services", "Mentor engineers on testing practices"),
                        List.of("5+ years of full-stack experience", "React, TypeScript, Node.js, and PostgreSQL", "Experience with healthcare data"),
                        List.of("HIPAA experience", "Playwright or Cypress"), "$155,000 – $180,000"),
                0, 10, List.of(step(Wishlist, 4), step(Applied, 0)));
        fernwood.setFollowUpDate(today.plusDays(7));
        fernwood.setFitAnalysis(fit(91, "Excellent match: patient-scheduling work at Tallgrass is almost exactly this role.",
                List.of("React", "TypeScript", "Node.js", "GraphQL", "PostgreSQL", "Playwright"), List.of("HIPAA"),
                List.of("Built a patient-scheduling app used by 40 clinics", "GraphQL APIs at 2M requests a day"),
                List.of("HIPAA compliance is not mentioned on your profile"),
                List.of("Quantify the no-show reduction in your opening line", "Ask your referrer about the team's on-call load"), 1));
        fernwood.setCoverLetter("""
                I'm excited to apply for the Senior Full-Stack Engineer role at Fernwood Health. Helping community \
                clinics keep patients on track is work I know well and care about.

                At Tallgrass Health Analytics I built a patient-scheduling web app in React and TypeScript that 40 clinics \
                use every day, and it cut no-shows by 18%. Behind it, I designed GraphQL APIs on Node.js and PostgreSQL \
                that serve 2 million requests a day with p95 latency under 120 ms.

                I also brought Playwright end-to-end testing into our CI pipeline, which roughly halved production \
                regressions, and led our WCAG 2.1 AA accessibility work. I'd bring the same focus on reliability, \
                testing, and inclusive design to Fernwood's patient and clinic tools.

                I'd love to talk about how I can help your team ship features clinics can depend on.""");
        fernwood.setTailoredResume(ResumeFormatter.format(profile,
                "Full-stack engineer who builds patient-facing health software in React, TypeScript, and Node.js, "
                        + "with a record of reliable GraphQL APIs and well-tested, accessible interfaces.",
                List.of("React", "TypeScript", "Node.js", "GraphQL", "PostgreSQL", "Playwright", "Jest", "AWS",
                        "Accessibility (WCAG)"),
                entries.stream()
                        .filter(e -> e.getSection() != ProfileSection.VOLUNTEER && !"Pinewick Studio".equals(e.getOrganization()))
                        .map(e -> new ResumeFormatter.Item(e, ResumeFormatter.bullets(e.getDescription())))
                        .toList()));
        note(fernwood, "Referred by Sam Okafor (former Tallgrass teammate). Sam says the team ships weekly.", 3);
        Note edited = note(fernwood, "Submitted with the tailored resume and cover letter. Follow up with Alana next week.", 0);
        edited.setUpdatedAt(at(0).plusHours(4));

        Job remote = job(c.get("100% Remote Labs"), "Full-Stack Developer", "Wellfound", "$110,000 – $130,000",
                posting("Full-Stack Developer", "100% Remote Labs", "build web apps for nonprofit clients",
                        List.of("Build client projects in React and Node.js", "Estimate and scope work with clients"),
                        List.of("3+ years of full-stack JavaScript", "Clear written communication"),
                        List.of("Nonprofit experience"), "$110,000 – $130,000"),
                1, null, List.of(step(Wishlist, 2), step(Applied, 1)));
        remote.setFollowUpDate(today.plusDays(6));

        Job sundial = job(c.get("Sundial Payments"), "Frontend Platform Engineer", "LinkedIn", "$145,000 – $165,000",
                posting("Frontend Platform Engineer", "Sundial Payments", "own the build tooling and shared UI every product team relies on",
                        List.of("Maintain the monorepo build and CI", "Own shared React components", "Improve developer experience"),
                        List.of("Experience with build tooling (Vite, webpack)", "Strong TypeScript and React"),
                        List.of("Payments experience"), "$145,000 – $165,000"),
                9, null, List.of(step(Wishlist, 11), step(Applied, 9)));
        sundial.setFollowUpDate(today.minusDays(2));
        sundial.setFitAnalysis(fit(72, "Good match on React and TypeScript; build-tooling depth is the main question.",
                List.of("React", "TypeScript", "CI/CD", "Jest"), List.of("Vite / webpack internals", "Monorepo tooling"),
                List.of("CI improvements with Playwright"), List.of("No build-tooling ownership on your profile"),
                List.of("Describe how you set up the Playwright CI pipeline"), 8));
        sundial.setCoverLetter("""
                I'm applying for the Frontend Platform Engineer role at Sundial Payments. I enjoy making other engineers \
                faster, and I'd welcome the chance to do that full-time.

                At Tallgrass Health Analytics I added Playwright end-to-end testing to our CI pipeline and helped the team \
                adopt it, which roughly halved production regressions. I've worked in React and TypeScript for seven \
                years, across health tech and public transit.

                I'd be glad to talk about how I could help your product teams ship with confidence.""");
        note(sundial, "Applied on LinkedIn. No response yet; follow-up is overdue.", 9);

        Job ironleaf = job(c.get("Ironleaf Security"), "Software Engineer, Web Security", "Company site", "$140,000 – $160,000",
                posting("Software Engineer, Web Security", "Ironleaf Security", "build the dashboard customers use to manage browser policies",
                        List.of("Build secure React interfaces", "Design APIs with security reviews", "Threat-model new features"),
                        List.of("Web security fundamentals (XSS, CSRF, CSP)", "React and TypeScript"),
                        List.of("Security certifications", "Go"), "$140,000 – $160,000"),
                7, null, List.of(step(Wishlist, 8), step(Applied, 7)));
        ironleaf.setFollowUpDate(today);
        ironleaf.setFitAnalysis(fit(64, "Partial match: strong frontend skills, but the posting leans on security expertise you haven't listed.",
                List.of("React", "TypeScript", "REST APIs"), List.of("Web security (CSP, CSRF)", "Go", "Threat modeling"),
                List.of("Production React at scale"), List.of("No security-focused work on your profile"),
                List.of("Add any security work you've done (auth flows, CSP) to your profile before the screen"), 6));

        Job northstar = job(c.get("Northstar Freightworks"), "Senior Software Engineer, Routing", "Built In Colorado",
                "$150,000 – $170,000", posting("Senior Software Engineer, Routing", "Northstar Freightworks",
                        "make route planning faster for dispatchers",
                        List.of("Build map-based planning tools", "Optimize routing APIs"),
                        List.of("5+ years of software engineering", "Experience with maps or geospatial data"),
                        List.of("PostGIS", "Python"), "$150,000 – $170,000"),
                20, null, List.of(step(Wishlist, 22), step(Applied, 20)));
        northstar.setFollowUpDate(today.plusDays(3));

        // Interviewing: rounds in the past, today, in 2 days, and in 9 days (outside the 7-day window).
        Job meadowlark = job(c.get("Meadowlark Games"), "Web Platform Engineer", "Referral", "$135,000 – $155,000",
                posting("Web Platform Engineer", "Meadowlark Games", "run the accounts, store, and community site for our players",
                        List.of("Build account and store features in React and Node.js", "Keep the site fast on launch days"),
                        List.of("Full-stack TypeScript", "Experience with high-traffic sites"),
                        List.of("Love of indie games", "Payments integrations"), "$135,000 – $155,000"),
                16, null, List.of(step(Wishlist, 18), step(Applied, 16), step(AppliedStatus.Interview, 10)));
        interview(meadowlark, "Recruiter Screen", -10, "Talked with Jess (recruiter). Team of 6, launch in spring. Salary band confirmed.");
        interview(meadowlark, "Technical Interview", 0, "Live coding in TypeScript, 60 minutes. Review React performance and caching.");
        interview(meadowlark, "Onsite / Final", 9, null);
        note(meadowlark, "Prep: read their launch-day postmortem blog post.", 2);

        Job copperhill = job(c.get("Copperhill Civic Tech"), "Frontend Engineer, Accessibility", "Company site",
                "$130,000 – $150,000", posting("Frontend Engineer, Accessibility", "Copperhill Civic Tech",
                        "make government services usable by everyone",
                        List.of("Build accessible forms and flows", "Audit and fix accessibility issues", "Coach teams on inclusive design"),
                        List.of("Deep WCAG knowledge", "React and TypeScript", "Screen-reader testing"),
                        List.of("CPACC or similar certification", "Government experience"), "$130,000 – $150,000"),
                12, null, List.of(step(Wishlist, 14), step(Applied, 12), step(AppliedStatus.Interview, 5)));
        interview(copperhill, "Phone Screen", -5, "Hiring manager Dana. Asked about the WCAG remediation project; went well.");
        interview(copperhill, "Take-home Review", 2, "Walk through the accessible form take-home. Prepare to explain ARIA choices.");
        copperhill.setFitAnalysis(fit(95, "Exceptional match: accessibility is your specialty, and you hold the CPACC.",
                List.of("Accessibility (WCAG)", "React", "TypeScript", "Playwright", "Figma"), List.of(),
                List.of("CPACC certified", "Led WCAG 2.1 AA work across 60 screens", "Built a11y-check-action"),
                List.of("No government experience, though transit work is close"),
                List.of("Bring the transit accessibility capstone as a portfolio piece"), 11));
        copperhill.setCoverLetter("""
                I'm excited to apply for the Frontend Engineer, Accessibility role at Copperhill Civic Tech. Making public \
                services usable by everyone is the work I most want to do.

                At Tallgrass Health Analytics I led our WCAG 2.1 AA remediation across 60 screens and trained the team on \
                screen-reader testing. Before that, at Larimer Transit Authority, I built a real-time bus tracker used by \
                90,000 riders a month. I'm a Certified Professional in Accessibility Core Competencies, and I maintain \
                a11y-check-action, an open-source GitHub Action for automated accessibility checks.

                I'd love to help Copperhill build services that work for every resident.""");
        copperhill.setTailoredResume(ResumeFormatter.format(profile,
                "Accessibility-focused frontend engineer (CPACC) who builds inclusive React and TypeScript interfaces "
                        + "for public-facing services.",
                List.of("Accessibility (WCAG)", "React", "TypeScript", "Playwright", "Figma", "Jest", "Next.js"),
                entries.stream()
                        .map(e -> new ResumeFormatter.Item(e, ResumeFormatter.bullets(e.getDescription())))
                        .toList()));

        // Closed: an offer, two rejections (after interviewing and after applying), and a withdrawal.
        Job bramble = job(c.get("Bramble Bank"), "Senior Software Engineer, Digital Banking", "LinkedIn",
                "$158,000 – $172,000", posting("Senior Software Engineer, Digital Banking", "Bramble Bank",
                        "build the web banking experience for small businesses",
                        List.of("Build banking features in React and Node.js", "Work closely with compliance"),
                        List.of("5+ years of full-stack experience", "Strong testing habits"),
                        List.of("Fintech experience"), "$158,000 – $172,000"),
                30, null, List.of(step(Wishlist, 33), step(Applied, 30), step(AppliedStatus.Interview, 24), step(Offer, 3)));
        interview(bramble, "Phone Screen", -24, "Recruiter call; strong interest in accessibility background.");
        interview(bramble, "Technical Interview", -17, "Pair-programmed a transactions table with pagination.");
        interview(bramble, "Final Round", -10, "Met the CTO and two engineers. Asked about incident response.");
        bramble.setCoverLetter("""
                I'm applying for the Senior Software Engineer, Digital Banking role at Bramble Bank. Small businesses \
                deserve banking software that is as clear as it is reliable.

                I've spent seven years building React and TypeScript products on Node.js and PostgreSQL, including \
                GraphQL APIs that serve 2 million requests a day. I bring strong testing habits, from unit tests to \
                Playwright end-to-end suites, and a focus on accessible design.

                I'd welcome the chance to discuss how I can help your customers manage their money with confidence.""");
        note(bramble, "Offer: $165,000 base, 10% bonus, 4 weeks PTO. Decision due in one week.", 3);
        note(bramble, "Ask whether the start date can move two weeks later.", 2);

        Job fjordline = job(c.get("Fjordline Travel"), "Frontend Engineer", "Indeed", "$120,000 – $135,000",
                posting("Frontend Engineer", "Fjordline Travel", "make trip planning delightful",
                        List.of("Build itinerary and booking flows", "Work on mobile web performance"),
                        List.of("React", "Experience with maps"), List.of("Travel industry"), "$120,000 – $135,000"),
                40, null, List.of(step(Wishlist, 42), step(Applied, 40), step(AppliedStatus.Interview, 33), step(Rejected, 25)));
        interview(fjordline, "Technical Interview", -33, "Built a date-range picker. Ran out of time on keyboard support.");
        note(fjordline, "Rejected: they chose a candidate with React Native experience. Asked to stay in touch.", 25);

        Job glassbeam = job(c.get("Glassbeam Robotics"), "Software Engineer, Internal Tools", "LinkedIn", null,
                posting("Software Engineer, Internal Tools", "Glassbeam Robotics", "build tools our lab technicians use daily",
                        List.of("Build internal dashboards", "Integrate with robot telemetry"),
                        List.of("Python", "C++ experience"), List.of("Robotics"), null),
                35, null, List.of(step(Wishlist, 36), step(Applied, 35), step(Rejected, 21)));
        glassbeam.setFitAnalysis(fit(41, "Weak match: the role centers on C++ and robotics telemetry.",
                List.of("Python"), List.of("C++", "Robotics", "Telemetry pipelines"),
                List.of("Python automation at Larimer Transit"), List.of("No C++ or robotics experience"),
                List.of("Prioritize roles closer to web products"), 34));

        Job quarry = job(c.get("Quarry Hill Ventures"), "Founding Engineer", "Referral", "$120,000 + equity",
                posting("Founding Engineer", "Quarry Hill Ventures", "build our first product from scratch",
                        List.of("Choose the stack and build the MVP", "Talk to customers every week"),
                        List.of("Full-stack generalist", "Comfort with ambiguity"), List.of("Logistics"), "$120,000 + equity"),
                26, null, List.of(step(Wishlist, 27), step(Applied, 26), step(Withdrawn, 19)));
        note(quarry, "Withdrew: the compensation was mostly equity, which doesn't work for me right now.", 19);

        // Archived: an older posting for the same Pebblestone role (to show the duplicate-URL warning)
        // and a wishlist job whose deadline passed long ago.
        Job oldPebblestone = job(c.get("Pebblestone Insurance"), "Software Engineer II", "LinkedIn", null,
                posting("Software Engineer II", "Pebblestone Insurance", "build the policy-management app",
                        List.of("Build features in React"), List.of("2+ years of React"), List.of("Insurance"), null),
                70, null, List.of(step(Wishlist, 71), step(Applied, 70), step(Rejected, 55)));
        oldPebblestone.setJobUrl("https://Careers.Pebblestone.example/jobs/4821/?utm_source=linkedin&trk=feed");
        oldPebblestone.setArchived(true);

        Job oldSaltbox = job(c.get("Saltbox Media"), "Senior Web Engineer", "Indeed", null,
                posting("Senior Web Engineer", "Saltbox Media", "modernize our publishing platform",
                        List.of("Lead the CMS migration"), List.of("6+ years of web development"), List.of("Publishing"), null),
                null, -40, List.of(step(Wishlist, 50)));
        oldSaltbox.setArchived(true);

        jobRepository.flush();
        // created_at is set by the database on insert; backdate it so "Saved on" matches each job's story.
        for (Job job : jobRepository.findAll()) {
            LocalDateTime saved = job.getStatusChanges().stream()
                    .map(StatusChange::getChangedAt).min(LocalDateTime::compareTo).orElse(at(0));
            jdbc.update("UPDATE jobs SET created_at = ? WHERE id = ?", saved, job.getId());
        }
        for (Map.Entry<Note, Integer> n : noteAges.entrySet()) {
            jdbc.update("UPDATE notes SET created_at = ? WHERE id = ?", at(n.getValue()).plusHours(2), n.getKey().getId());
        }
    }

    // ── Builders ─────────────────────────────────────────────────────────────

    private record StatusStep(AppliedStatus status, int daysAgo) {}

    private static StatusStep step(AppliedStatus status, int daysAgo) {
        return new StatusStep(status, daysAgo);
    }

    /**
     * @param appliedDaysAgo null for jobs never applied to
     * @param deadlineInDays null for no deadline; negative for a past deadline
     * @param history        statuses in order; the job is saved on the day of the first one
     */
    private Job job(Company company, String title, String source, String salary, String description,
                    Integer appliedDaysAgo, Integer deadlineInDays, List<StatusStep> history) {
        Job job = new Job();
        job.setSample(true);
        job.setCompany(company);
        job.setJobTitle(title);
        job.setJobSource(source);
        job.setSalaryRange(salary);
        job.setJobDescription(description);
        job.setJobUrl("https://careers." + slug(company.getCompanyName()) + ".example/jobs/" + slug(title));
        job.setAppliedDate(appliedDaysAgo == null ? null : today.minusDays(appliedDaysAgo));
        job.setDeadline(deadlineInDays == null ? null : today.plusDays(deadlineInDays));
        job.setAppliedStatus(history.getLast().status());
        AppliedStatus previous = null;
        for (StatusStep s : history) {
            job.getStatusChanges().add(new StatusChange(job, previous, s.status(), at(s.daysAgo())));
            previous = s.status();
        }
        return jobRepository.save(job);
    }

    private FitAnalysis fit(int score, String verdict, List<String> matched, List<String> missing,
                            List<String> strengths, List<String> gaps, List<String> suggestions, int daysAgo) {
        return new FitAnalysis(score, verdict, matched, missing, strengths, gaps, suggestions, at(daysAgo));
    }

    private void interview(Job job, String round, int inDays, String notes) {
        Interview interview = new Interview();
        interview.setJob(job);
        interview.setRoundName(round);
        interview.setInterviewDate(today.plusDays(inDays));
        interview.setNotes(notes);
        job.getInterviews().add(interview);
    }

    private Note note(Job job, String text, int daysAgo) {
        Note note = new Note();
        note.setJob(job);
        note.setNote(text);
        job.getNotes().add(note);
        noteAges.put(note, daysAgo);
        return note;
    }

    private LocalDateTime at(int daysAgo) {
        return today.minusDays(daysAgo).atTime(LocalTime.of(10, 0));
    }

    private static String slug(String text) {
        return text.toLowerCase().replaceAll("[^a-z0-9]+", "-").replaceAll("(^-|-$)", "");
    }

    /** A realistic posting assembled from the role's specifics. */
    private static String posting(String title, String company, String mission, List<String> duties,
                                  List<String> required, List<String> preferred, String salary) {
        return Stream.of(
                        "## About " + company,
                        company + " is hiring a " + title + " to " + mission + ".",
                        "",
                        "## What you'll do",
                        bullets(duties),
                        "",
                        "## What we're looking for",
                        bullets(required),
                        "",
                        "## Nice to have",
                        bullets(preferred),
                        "",
                        "## Compensation and benefits",
                        (salary == null ? "Competitive salary" : salary)
                                + ", health, dental, and vision insurance, and a flexible hybrid or remote setup.")
                .reduce((a, b) -> a + "\n" + b).orElseThrow();
    }

    private static String bullets(List<String> items) {
        return String.join("\n", items.stream().map(i -> "- " + i).toList());
    }
}
