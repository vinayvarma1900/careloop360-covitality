package com.animal360.backend.repository;

import com.animal360.backend.entity.PharmacyProvider;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface PharmacyProviderRepository
        extends JpaRepository<PharmacyProvider, Long> {

    Optional<PharmacyProvider> findByUserId(Long userId);

    List<PharmacyProvider> findByVerificationStatus(
            String verificationStatus);

    List<PharmacyProvider> findByCityIgnoreCaseAndVerificationStatus(
            String city,
            String verificationStatus);

    List<PharmacyProvider> findByBusinessNameContainingIgnoreCaseAndVerificationStatus(
            String businessName,
            String verificationStatus);

    boolean existsByUserId(Long userId);
}