package com.animal360.backend.dto;

import java.time.LocalDate;

public record HealthPassportVaccinationResponse(

        Long vaccinationId,
        String vaccineName,
        Integer doseNumber,
        LocalDate administeredDate,
        LocalDate nextDueDate,
        Long administeredBy,
        Long appointmentId,
        String status,
        String notes

) {
}