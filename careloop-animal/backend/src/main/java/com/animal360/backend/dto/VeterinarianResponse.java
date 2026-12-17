package com.animal360.backend.dto;

public record VeterinarianResponse(
        Long vetId,
        String fullName,
        String qualification,
        String specialization,
        Integer experienceYears,
        String verificationStatus
) {
}