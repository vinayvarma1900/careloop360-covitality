package com.animal360.backend.dto;

import java.time.LocalDate;

public record ClinicalVaccinationRequest(

        String vaccineName,
        Integer doseNumber,
        LocalDate administeredDate,
        LocalDate nextDueDate,
        String notes,
        String changeReason

) {
}