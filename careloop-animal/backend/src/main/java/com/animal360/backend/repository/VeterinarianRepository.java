package com.animal360.backend.repository;

import com.animal360.backend.entity.Veterinarian;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface VeterinarianRepository
        extends JpaRepository<Veterinarian, Long> {

    Optional<Veterinarian> findByUserId(Long userId);

    List<Veterinarian> findByVerificationStatus(
            String verificationStatus
    );

    List<Veterinarian> findBySpecializationContainingIgnoreCase(
            String specialization
    );

    List<Veterinarian> findBySpecializationContainingIgnoreCaseAndVerificationStatus(
            String specialization,
            String verificationStatus
    );

    boolean existsByUserId(Long userId);
}