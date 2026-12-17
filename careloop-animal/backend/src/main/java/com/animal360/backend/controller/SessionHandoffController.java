package com.animal360.backend.controller;

import com.animal360.backend.repository.UserRepository;
import com.animal360.backend.security.JwtService;
import com.animal360.backend.service.SessionHandoffService;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.Map;

@RestController
@RequestMapping("/api/auth/handoff")
public class SessionHandoffController {

    private final SessionHandoffService handoffService;
    private final JwtService jwtService;
    private final UserRepository userRepository;

    public SessionHandoffController(
            SessionHandoffService handoffService,
            JwtService jwtService,
            UserRepository userRepository) {

        this.handoffService = handoffService;
        this.jwtService = jwtService;
        this.userRepository = userRepository;
    }

    @PostMapping("/issue")
    @PreAuthorize("hasRole('OWNER')")
    public ResponseEntity<?> issue(
            @RequestHeader(
                    value = "Authorization",
                    required = false
            ) String authorization,
            Authentication authentication) {

        if (authorization == null ||
                !authorization.startsWith("Bearer ") ||
                authentication == null) {

            throw unauthorized();
        }

        String token = authorization.substring(7);

        try {
            if (!jwtService.isTokenValid(
                    token, authentication.getName())) {

                throw unauthorized();
            }
        } catch (Exception exception) {
            throw unauthorized();
        }

        String code = handoffService.issue(token);

        return ResponseEntity.ok()
                .header("Cache-Control", "no-store")
                .body(Map.of(
                        "code", code,
                        "expires_in", 30
                ));
    }

    @PostMapping("/redeem")
    public ResponseEntity<?> redeem(
            @RequestBody HandoffRequest request) {

        String token = handoffService.redeem(
                request.code()
        );

        String email;

        try {
            email = jwtService.extractEmail(token);

            if (!jwtService.isTokenValid(token, email)) {
                throw unauthorized();
            }

        } catch (Exception exception) {
            throw unauthorized();
        }

        var user = userRepository.findByEmail(email)
                .orElseThrow(this::unauthorized);

        if (!"OWNER".equals(String.valueOf(user.getRole()))) {

            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Animal owner access required"
            );
        }

        return ResponseEntity.ok()
                .header("Cache-Control", "no-store")
                .body(Map.of(
                        "token", token,
                        "userId", user.getUserId(),
                        "fullName", user.getFullName(),
                        "email", user.getEmail(),
                        "role", "OWNER"
                ));
    }

    public record HandoffRequest(String code) {}

    private ResponseStatusException unauthorized() {

        return new ResponseStatusException(
                HttpStatus.UNAUTHORIZED,
                "Invalid or expired session"
        );
    }
}