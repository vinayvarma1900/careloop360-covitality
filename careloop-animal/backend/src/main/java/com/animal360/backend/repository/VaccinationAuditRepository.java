package com.animal360.backend.repository;

import com.animal360.backend.entity.VaccinationAudit;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface VaccinationAuditRepository
        extends JpaRepository<VaccinationAudit, Long> {

    List<VaccinationAudit>
        findByVaccinationIdOrderByAuditIdAsc(
            Long vaccinationId
        );
}