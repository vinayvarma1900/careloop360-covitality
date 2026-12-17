
package com.animal360.backend.dto;

import java.time.LocalDate;

public record HealthPassportMedicalRecordResponse(

        Long recordId,
        Long vetId,
        Long appointmentId,
        String recordType,
        String diagnosis,
        String symptoms,
        String treatment,
        String notes,
        LocalDate recordDate

) {
}
