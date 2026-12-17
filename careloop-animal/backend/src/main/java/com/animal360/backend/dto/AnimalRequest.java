package com.animal360.backend.dto;

import jakarta.validation.constraints.*;
import java.time.LocalDate;

public class AnimalRequest {

    @NotNull(message = "Owner ID is required")
    @Positive(message = "Owner ID must be positive")
    private Long ownerId;

    @NotNull(message = "Species ID is required")
    @Positive(message = "Species ID must be positive")
    private Long speciesId;

    @NotBlank(message = "Animal name is required")
    private String animalName;

    private String breed;

    private LocalDate dateOfBirth;

    @Pattern(
        regexp = "MALE|FEMALE|UNKNOWN",
        message = "Gender must be MALE, FEMALE or UNKNOWN"
    )
    private String gender = "UNKNOWN";

    public Long getOwnerId() {
        return ownerId;
    }

    public void setOwnerId(Long ownerId) {
        this.ownerId = ownerId;
    }

    public Long getSpeciesId() {
        return speciesId;
    }

    public void setSpeciesId(Long speciesId) {
        this.speciesId = speciesId;
    }

    public String getAnimalName() {
        return animalName;
    }

    public void setAnimalName(String animalName) {
        this.animalName = animalName;
    }

    public String getBreed() {
        return breed;
    }

    public void setBreed(String breed) {
        this.breed = breed;
    }

    public LocalDate getDateOfBirth() {
        return dateOfBirth;
    }

    public void setDateOfBirth(LocalDate dateOfBirth) {
        this.dateOfBirth = dateOfBirth;
    }

    public String getGender() {
        return gender;
    }

    public void setGender(String gender) {
        this.gender = gender;
    }
}