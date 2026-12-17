
package com.animal360.backend.service;

import com.animal360.backend.dto.UserRegistrationRequest;
import com.animal360.backend.dto.UserRegistrationResponse;
import com.animal360.backend.dto.UserLoginRequest;
import com.animal360.backend.dto.UserLoginResponse;
import com.animal360.backend.entity.User;
import com.animal360.backend.repository.UserRepository;
import com.animal360.backend.exception.DuplicateEmailException;
import com.animal360.backend.exception.InvalidCredentialsException;
import com.animal360.backend.security.JwtService;

import jakarta.persistence.EntityManager;
import jakarta.transaction.Transactional;

import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

@Service
public class UserService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final EntityManager entityManager;
    private final JwtService jwtService;

    public UserService(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            EntityManager entityManager,
            JwtService jwtService) {

        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.entityManager = entityManager;
        this.jwtService = jwtService;
    }

    // USER REGISTRATION
    @Transactional
    public UserRegistrationResponse registerUser(
            UserRegistrationRequest request) {

        if (userRepository.existsByEmail(request.getEmail())) {
            throw new DuplicateEmailException(
                    "Email is already registered"
            );
        }

        User user = new User();

        user.setFullName(request.getFullName());
        user.setEmail(request.getEmail());
        user.setPasswordHash(
                passwordEncoder.encode(request.getPassword())
        );
        user.setPhone(request.getPhone());
        user.setRole("OWNER");

        User savedUser = userRepository.saveAndFlush(user);

        entityManager.refresh(savedUser);

        return new UserRegistrationResponse(
                savedUser.getUserId(),
                savedUser.getFullName(),
                savedUser.getEmail(),
                savedUser.getRole(),
                savedUser.getCreatedAt()
        );
    }

    // USER LOGIN WITH JWT
    public UserLoginResponse loginUser(
            UserLoginRequest request) {

        User user = userRepository.findByEmail(request.getEmail())
                .orElseThrow(() ->
                        new InvalidCredentialsException(
                                "Invalid email or password"
                        )
                );

        if (!passwordEncoder.matches(
                request.getPassword(),
                user.getPasswordHash())) {

            throw new InvalidCredentialsException(
                    "Invalid email or password"
            );
        }

        String token = jwtService.generateToken(user);

        return new UserLoginResponse(
                user.getUserId(),
                user.getFullName(),
                user.getEmail(),
                user.getRole(),
                token
        );
    }
}
