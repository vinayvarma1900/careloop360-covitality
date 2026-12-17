
package com.animal360.backend.dto;

import java.time.LocalDateTime;

public record HealthPassportMedicalDocumentResponse(

        Long documentId,
        Long recordId,
        String documentName,
        String documentType,
        String verificationStatus,
        LocalDateTime uploadedAt

) {
}
