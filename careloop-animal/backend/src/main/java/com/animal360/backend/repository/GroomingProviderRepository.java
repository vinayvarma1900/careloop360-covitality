package com.animal360.backend.repository;

import com.animal360.backend.entity.GroomingProvider;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import org.springframework.data.jpa.repository.Lock;
import jakarta.persistence.LockModeType;

import java.util.List;
import java.util.Optional;

@Repository
public interface GroomingProviderRepository
        extends JpaRepository<GroomingProvider, Long> {

    List<GroomingProvider> findByVerificationStatus(
            String verificationStatus);

    List<GroomingProvider> findByCityIgnoreCaseAndVerificationStatus(
            String city, String verificationStatus);

    List<GroomingProvider> findByBusinessNameContainingIgnoreCaseAndVerificationStatus(
            String businessName, String verificationStatus);

    Optional<GroomingProvider> findByUserId(Long userId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<GroomingProvider> findByProviderId(Long providerId);
}