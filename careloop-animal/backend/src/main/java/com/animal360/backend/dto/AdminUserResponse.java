package com.animal360.backend.dto;

public record AdminUserResponse(

        Long userId,
        String fullName,
        String email,
        String role

) {
}