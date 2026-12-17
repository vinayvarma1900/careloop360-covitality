package com.animal360.backend.dto;

import java.time.LocalDateTime;

public class UserRegistrationResponse {

    private Long userId;
    private String fullName;
    private String email;
    private String role;
    private LocalDateTime createdAt;

    public UserRegistrationResponse(Long userId, String fullName,
                                    String email, String role,
                                    LocalDateTime createdAt) {
        this.userId = userId;
        this.fullName = fullName;
        this.email = email;
        this.role = role;
        this.createdAt = createdAt;
    }

    public Long getUserId() {
        return userId;
    }

    public String getFullName() {
        return fullName;
    }

    public String getEmail() {
        return email;
    }

    public String getRole() {
        return role;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }
}