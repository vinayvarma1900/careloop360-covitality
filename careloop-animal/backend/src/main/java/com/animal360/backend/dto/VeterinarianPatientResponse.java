package com.animal360.backend.dto;

import java.time.LocalDate;

public record VeterinarianPatientResponse(
        Long animalId,
        String animalName,
        Long speciesId,
        String breed,
        LocalDate dateOfBirth,
        String gender
) {
}