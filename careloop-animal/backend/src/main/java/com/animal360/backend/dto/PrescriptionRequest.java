
package com.animal360.backend.dto;

import java.time.LocalDate;

public record PrescriptionRequest(

        String medicineName,

        String dosage,

        String frequency,

        LocalDate startDate,

        LocalDate endDate,

        String instructions,

        String changeReason

) {
}
