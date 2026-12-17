package com.animal360.backend.controller;

import com.animal360.backend.dto.ClinicalMedicalRecordRequest;
import com.animal360.backend.entity.MedicalRecord;
import com.animal360.backend.entity.MedicalRecordAudit;
import com.animal360.backend.service.VeterinarianMedicalRecordService;

import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/veterinarians/me/medical-records")
@PreAuthorize("hasRole('VETERINARIAN')")
public class VeterinarianMedicalRecordController {

    private final VeterinarianMedicalRecordService clinicalService;

    public VeterinarianMedicalRecordController(
            VeterinarianMedicalRecordService clinicalService) {

        this.clinicalService = clinicalService;
    }

    // CREATE CLINICAL RECORD
    @PostMapping("/appointment/{appointmentId}")
    public ResponseEntity<MedicalRecord> createRecord(
            @PathVariable Long appointmentId,
            @RequestBody ClinicalMedicalRecordRequest request) {

        MedicalRecord record =
                clinicalService.createRecord(
                        appointmentId,
                        request);

        return ResponseEntity
                .status(HttpStatus.CREATED)
                .cacheControl(CacheControl.noStore())
                .body(record);
    }

    // UPDATE CLINICAL RECORD
    @PutMapping("/appointment/{appointmentId}/{recordId}")
    public ResponseEntity<MedicalRecord> updateRecord(
            @PathVariable Long appointmentId,
            @PathVariable Long recordId,
            @RequestBody ClinicalMedicalRecordRequest request) {

        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(clinicalService.updateRecord(
                        appointmentId,
                        recordId,
                        request));
    }

    // READ PATIENT RECORDS
    @GetMapping("/animal/{animalId}")
    public ResponseEntity<List<MedicalRecord>> getPatientRecords(
            @PathVariable Long animalId) {

        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(clinicalService.getPatientRecords(animalId));
    }

    // READ CLINICAL AUDIT HISTORY
    @GetMapping("/{recordId}/audit")
    public ResponseEntity<List<MedicalRecordAudit>> getAuditHistory(
            @PathVariable Long recordId) {

        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(clinicalService.getAuditHistory(recordId));
    }
}