package com.animal360.backend.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "clinic_veterinarians")
public class ClinicVeterinarian {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "clinic_vet_id")
    private Long clinicVetId;

    @Column(name = "clinic_id", nullable = false)
    private Long clinicId;

    @Column(name = "vet_id", nullable = false)
    private Long vetId;

    public Long getClinicVetId() {
        return clinicVetId;
    }

    public void setClinicVetId(Long clinicVetId) {
        this.clinicVetId = clinicVetId;
    }

    public Long getClinicId() {
        return clinicId;
    }

    public void setClinicId(Long clinicId) {
        this.clinicId = clinicId;
    }

    public Long getVetId() {
        return vetId;
    }

    public void setVetId(Long vetId) {
        this.vetId = vetId;
    }
}