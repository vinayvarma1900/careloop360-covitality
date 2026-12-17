package com.animal360.backend.entity;

import jakarta.persistence.*;

@Entity
@Table(
    name = "grooming_service_species",
    uniqueConstraints = {
        @UniqueConstraint(
            columnNames = {"service_id", "species_id"}
        )
    }
)
public class GroomingServiceSpecies {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id")
    private Long id;

    @Column(name = "service_id", nullable = false)
    private Long serviceId;

    @Column(name = "species_id", nullable = false)
    private Long speciesId;

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public Long getServiceId() {
        return serviceId;
    }

    public void setServiceId(Long serviceId) {
        this.serviceId = serviceId;
    }

    public Long getSpeciesId() {
        return speciesId;
    }

    public void setSpeciesId(Long speciesId) {
        this.speciesId = speciesId;
    }
}