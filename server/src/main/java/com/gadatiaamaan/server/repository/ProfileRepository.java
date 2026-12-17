package com.gadatiaamaan.server.repository;

import com.gadatiaamaan.server.model.Profile;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ProfileRepository extends JpaRepository<Profile, Long> {
}
