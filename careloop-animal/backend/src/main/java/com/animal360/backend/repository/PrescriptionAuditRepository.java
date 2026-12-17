
package com.animal360.backend.repository;

import com.animal360.backend.entity.PrescriptionAudit;

import org.springframework.data.repository.Repository;

import java.util.List;

public interface PrescriptionAuditRepository
        extends Repository<PrescriptionAudit, Long> {

    PrescriptionAudit save(PrescriptionAudit audit);

    List<PrescriptionAudit>
            findByPrescriptionIdOrderByAuditIdAsc(
                    Long prescriptionId);
}
