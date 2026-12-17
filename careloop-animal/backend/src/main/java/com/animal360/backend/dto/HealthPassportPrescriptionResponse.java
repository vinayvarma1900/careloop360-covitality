
package com.animal360.backend.dto;

import java.time.LocalDate;

public record HealthPassportPrescriptionResponse(

        Long prescriptionId,
        Long vetId,
        Long medicalRecordId,
        String medicineName,
        String dosage,
        String frequency,
        LocalDate startDate,
        LocalDate endDate,
        String instructions

) {
}
