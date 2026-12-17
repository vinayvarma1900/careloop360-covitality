package com.animal360.backend.repository;

import com.animal360.backend.entity.Clinic;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface ClinicRepository extends JpaRepository<Clinic, Long> {

    List<Clinic> findByVerificationStatus(String verificationStatus);

    List<Clinic> findByCityIgnoreCase(String city);

    List<Clinic> findByCityIgnoreCaseAndVerificationStatus(
            String city,
            String verificationStatus
    );

    List<Clinic> findByClinicNameContainingIgnoreCase(String clinicName);
}