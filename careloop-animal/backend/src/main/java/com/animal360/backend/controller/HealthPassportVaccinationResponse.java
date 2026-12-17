
package com.animal360.backend.controller;

import java.time.LocalDate;

public record HealthPassportVaccinationResponse(

        Long vaccinationId,
        String vaccineName,
        Integer doseNumber,
        LocalDate administeredDate,
        LocalDate nextDueDate,
        Long administeredBy,
        String status,
        String notes

) {
}
