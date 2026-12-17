
package com.animal360.backend.dto;

import java.time.LocalDate;

public record VeterinarianPatientDetailsResponse(

        Long animalId,
        String animalName,
        Long speciesId,
        String breed,
        LocalDate dateOfBirth,
        String gender,
        Long totalAppointments,
        Long pendingAppointments,
        Long confirmedAppointments,
        Long completedAppointments,
        Long cancelledAppointments

) {
}
