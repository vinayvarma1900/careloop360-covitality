package com.animal360.backend.dto;

import java.time.LocalDate;

public record ClinicalMedicalRecordRequest(
        String recordType,
        String diagnosis,
        String symptoms,
        String treatment,
        String notes,
        LocalDate recordDate,
        String changeReason
) {
}