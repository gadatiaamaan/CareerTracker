package com.gadatiaamaan.server.service;

import com.gadatiaamaan.server.ai.Texts;
import com.gadatiaamaan.server.dto.ProfileEntryRequest;
import com.gadatiaamaan.server.dto.ProfileEntryResponse;
import com.gadatiaamaan.server.dto.ProfileRequest;
import com.gadatiaamaan.server.dto.ProfileResponse;
import com.gadatiaamaan.server.model.Profile;
import com.gadatiaamaan.server.model.ProfileEntry;
import com.gadatiaamaan.server.model.ProfileSection;
import com.gadatiaamaan.server.repository.ProfileEntryRepository;
import com.gadatiaamaan.server.repository.ProfileRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.ArrayList;
import java.time.LocalDate;
import java.util.Collection;
import java.util.Comparator;
import java.util.EnumSet;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

/** The user's career profile: contact details, summary, skills, and section entries. */
@Service
@Transactional
public class ProfileService {

    private final ProfileRepository profileRepository;
    private final ProfileEntryRepository entryRepository;

    public ProfileService(ProfileRepository profileRepository, ProfileEntryRepository entryRepository) {
        this.profileRepository = profileRepository;
        this.entryRepository = entryRepository;
    }

    /** The profile, or an empty one if it has never been saved. Never creates a row. */
    @Transactional(readOnly = true)
    public ProfileResponse getProfile() {
        return ProfileResponse.from(currentProfile(), entryRepository.findAllInResumeOrder().stream()
                .map(ProfileEntryResponse::from)
                .toList());
    }

    /** The stored profile, or a new unsaved one. */
    @Transactional(readOnly = true)
    public Profile currentProfile() {
        return profileRepository.findById(Profile.SINGLETON_ID).orElseGet(Profile::new);
    }

    @Transactional(readOnly = true)
    public List<ProfileEntry> entriesInResumeOrder() {
        return entryRepository.findAllInResumeOrder();
    }

    /** Whether there is enough in the profile for the AI to tailor anything. */
    @Transactional(readOnly = true)
    public boolean hasContent() {
        Profile profile = currentProfile();
        return entryRepository.count() > 0 || !profile.getSkills().isEmpty() || !Texts.isBlank(profile.getSummary());
    }

    public ProfileResponse updateProfile(ProfileRequest request) {
        Profile profile = currentProfile();
        profile.setFullName(Texts.clean(request.fullName()));
        profile.setHeadline(Texts.clean(request.headline()));
        profile.setEmail(Texts.clean(request.email()));
        profile.setPhone(Texts.clean(request.phone()));
        profile.setLocation(Texts.clean(request.location()));
        profile.setLinkedinUrl(Texts.clean(request.linkedinUrl()));
        profile.setGithubUrl(Texts.clean(request.githubUrl()));
        profile.setWebsiteUrl(Texts.clean(request.websiteUrl()));
        profile.setSummary(Texts.clean(request.summary()));
        if (request.skills() != null) {
            profile.setSkills(normalizeSkills(request.skills()));
        }
        if (request.weeklyGoal() != null) {
            profile.setWeeklyGoal(request.weeklyGoal());
        }
        // Once edited, a sample profile is the user's own and survives "Remove sample data".
        profile.setSample(false);
        profileRepository.saveAndFlush(profile);
        return getProfile();
    }

    public ProfileEntryResponse createEntry(ProfileEntryRequest request) {
        ProfileEntry entry = new ProfileEntry();
        apply(entry, request);
        entry.setPosition(entryRepository.findMaxPosition(request.section()) + 1);
        return ProfileEntryResponse.from(entryRepository.save(entry));
    }

    public ProfileEntryResponse updateEntry(Long id, ProfileEntryRequest request) {
        ProfileEntry entry = findEntry(id);
        ProfileSection previousSection = entry.getSection();
        apply(entry, request);
        if (previousSection != request.section()) {
            entry.setPosition(entryRepository.findMaxPosition(request.section()) + 1);
        }
        return ProfileEntryResponse.from(entry);
    }

    public void deleteEntry(Long id) {
        entryRepository.delete(findEntry(id));
    }

    /** Reorders a section. {@code ids} must list every entry in the section exactly once. */
    public List<ProfileEntryResponse> reorderSection(ProfileSection section, List<Long> ids) {
        List<ProfileEntry> entries = entryRepository.findBySectionOrderByPositionAscIdAsc(section);
        Map<Long, ProfileEntry> byId = entries.stream()
                .collect(Collectors.toMap(ProfileEntry::getId, e -> e, (a, b) -> a, LinkedHashMap::new));
        if (ids.size() != byId.size() || !byId.keySet().equals(new HashSet<>(ids))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "ids: must list every entry in the " + section + " section exactly once");
        }
        for (int i = 0; i < ids.size(); i++) {
            byId.get(ids.get(i)).setPosition(i);
        }
        return ids.stream().map(byId::get).map(ProfileEntryResponse::from).toList();
    }

    /**
     * Adds entries that are not already in the profile.
     *
     * @return how many were added; the rest matched an existing entry
     */
    public int addEntriesSkippingDuplicates(Collection<ProfileEntryRequest> requests) {
        Set<String> existing = entryRepository.findAll().stream()
                .map(ProfileService::duplicateKey)
                .collect(Collectors.toCollection(HashSet::new));
        int added = 0;
        Set<ProfileSection> changed = EnumSet.noneOf(ProfileSection.class);
        for (ProfileEntryRequest request : requests) {
            ProfileEntry entry = new ProfileEntry();
            apply(entry, request);
            if (existing.add(duplicateKey(entry))) {
                entry.setPosition(entryRepository.findMaxPosition(request.section()) + 1);
                entryRepository.saveAndFlush(entry);
                changed.add(entry.getSection());
                added++;
            }
        }
        changed.forEach(this::sortSectionByDate);
        return added;
    }

    /**
     * Orders a section newest first (current roles, then by end date, then by start date; undated entries last),
     * so imported entries land in resume order instead of at the bottom. The sort is stable, so entries with the
     * same dates keep their relative order.
     */
    private void sortSectionByDate(ProfileSection section) {
        List<ProfileEntry> entries = new ArrayList<>(entryRepository.findBySectionOrderByPositionAscIdAsc(section));
        Comparator<ProfileEntry> newestFirst = Comparator
                .comparing(ProfileService::recency, Comparator.nullsLast(Comparator.reverseOrder()))
                .thenComparing(ProfileEntry::getStartDate, Comparator.nullsLast(Comparator.reverseOrder()));
        entries.sort(newestFirst);
        for (int i = 0; i < entries.size(); i++) {
            entries.get(i).setPosition(i);
        }
        entryRepository.saveAll(entries);
    }

    private static LocalDate recency(ProfileEntry e) {
        if (e.isCurrent()) return LocalDate.MAX;
        return e.getEndDate() != null ? e.getEndDate() : e.getStartDate();
    }

    /** Saves the profile. Used by imports, which merge into it field by field. */
    public void save(Profile profile) {
        profileRepository.saveAndFlush(profile);
    }

    /** Trims skills and removes blanks and case-insensitive duplicates, keeping the first spelling. */
    public static List<String> normalizeSkills(Collection<String> skills) {
        Set<String> seen = new HashSet<>();
        List<String> result = new ArrayList<>();
        for (String skill : skills) {
            String cleaned = Texts.clean(skill);
            if (cleaned != null && seen.add(cleaned.toLowerCase(Locale.ROOT))) {
                result.add(cleaned);
            }
        }
        return result;
    }

    /**
     * Entries in the same section with the same title, organization, and start month are duplicates. Education
     * compares only the start year, because LinkedIn exports schools with years and resumes often add a month.
     */
    private static String duplicateKey(ProfileEntry e) {
        String start = e.getStartDate() == null ? ""
                : e.getSection() == ProfileSection.EDUCATION ? String.valueOf(e.getStartDate().getYear())
                : e.getStartDate().withDayOfMonth(1).toString();
        return String.join("|", e.getSection().name(), lower(e.getTitle()), lower(e.getOrganization()), start);
    }

    private static String lower(String value) {
        return value == null ? "" : value.strip().toLowerCase(Locale.ROOT);
    }

    private ProfileEntry findEntry(Long id) {
        return entryRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Profile entry not found"));
    }

    private static void apply(ProfileEntry entry, ProfileEntryRequest request) {
        if (request.startDate() != null && request.endDate() != null && request.endDate().isBefore(request.startDate())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "endDate: cannot be before the start date");
        }
        entry.setSection(request.section());
        entry.setTitle(request.title().strip());
        entry.setOrganization(Texts.clean(request.organization()));
        entry.setLocation(Texts.clean(request.location()));
        entry.setStartDate(request.startDate() == null ? null : request.startDate().withDayOfMonth(1));
        entry.setCurrent(request.current());
        // A current role has no end date.
        entry.setEndDate(request.current() || request.endDate() == null ? null : request.endDate().withDayOfMonth(1));
        entry.setDescription(Texts.clean(request.description()));
        entry.setUrl(Texts.clean(request.url()));
    }
}
