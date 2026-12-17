
package com.animal360.backend.dto;

import java.time.LocalDate;
import java.util.List;

public record VeterinarianHealthPassportResponse(

        Long animalId,
        String animalName,
        Long speciesId,
        String breed,
        LocalDate dateOfBirth,
        String gender,

        List<HealthPassportMedicalRecordResponse> medicalRecords,

        List<HealthPassportVaccinationResponse> vaccinations,

        List<HealthPassportPrescriptionResponse> prescriptions,

        List<HealthPassportMedicalDocumentResponse> medicalDocuments

) {
}
