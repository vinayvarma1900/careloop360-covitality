package com.animal360.backend.repository;

import com.animal360.backend.entity.MedicalRecordAudit;

import org.springframework.data.repository.Repository;

import java.util.List;

public interface MedicalRecordAuditRepository
        extends Repository<MedicalRecordAudit, Long> {

    MedicalRecordAudit save(MedicalRecordAudit audit);

    List<MedicalRecordAudit>
        findByRecordIdOrderByAuditIdAsc(Long recordId);
}