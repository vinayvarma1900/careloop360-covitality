
package com.animal360.backend.entity;

import jakarta.persistence.*;

import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.Instant;
import java.util.Map;

@Entity
@Table(name = "prescription_audit")
public class PrescriptionAudit {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "audit_id")
    private Long auditId;

    @Column(
            name = "prescription_id",
            nullable = false,
            updatable = false
    )
    private Long prescriptionId;

    @Column(
            name = "changed_by",
            nullable = false,
            updatable = false
    )
    private Long changedBy;

    @Column(
            name = "action",
            nullable = false,
            updatable = false
    )
    private String action;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(
            name = "previous_data",
            columnDefinition = "jsonb",
            updatable = false
    )
    private Map<String, Object> previousData;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(
            name = "new_data",
            columnDefinition = "jsonb",
            nullable = false,
            updatable = false
    )
    private Map<String, Object> newData;

    @Column(
            name = "change_reason",
            updatable = false
    )
    private String changeReason;

    @Column(
            name = "changed_at",
            insertable = false,
            updatable = false
    )
    private Instant changedAt;

    protected PrescriptionAudit() {
    }

    public PrescriptionAudit(
            Long prescriptionId,
            Long changedBy,
            String action,
            Map<String, Object> previousData,
            Map<String, Object> newData,
            String changeReason) {

        this.prescriptionId = prescriptionId;
        this.changedBy = changedBy;
        this.action = action;
        this.previousData = previousData;
        this.newData = newData;
        this.changeReason = changeReason;
    }

    public Long getAuditId() {
        return auditId;
    }

    public Long getPrescriptionId() {
        return prescriptionId;
    }

    public Long getChangedBy() {
        return changedBy;
    }

    public String getAction() {
        return action;
    }

    public Map<String, Object> getPreviousData() {
        return previousData;
    }

    public Map<String, Object> getNewData() {
        return newData;
    }

    public String getChangeReason() {
        return changeReason;
    }

    public Instant getChangedAt() {
        return changedAt;
    }
}
