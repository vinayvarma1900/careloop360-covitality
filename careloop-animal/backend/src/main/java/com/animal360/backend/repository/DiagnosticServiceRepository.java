package com.animal360.backend.repository;

import com.animal360.backend.entity.DiagnosticService;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface DiagnosticServiceRepository
        extends JpaRepository<DiagnosticService, Long> {

    List<DiagnosticService> findByClinicId(Long clinicId);

    List<DiagnosticService> findByAvailabilityTrue();

    List<DiagnosticService> findByClinicIdAndAvailabilityTrue(
            Long clinicId
    );

    List<DiagnosticService> findByServiceNameContainingIgnoreCaseAndAvailabilityTrue(
            String serviceName
    );

    boolean existsByServiceIdAndClinicIdAndAvailabilityTrue(
            Long serviceId,
            Long clinicId
    );
}