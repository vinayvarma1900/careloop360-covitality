
package com.animal360.backend.controller;

import com.animal360.backend.dto.PrescriptionRequest;
import com.animal360.backend.entity.Prescription;
import com.animal360.backend.entity.PrescriptionAudit;
import com.animal360.backend.service.VeterinarianPrescriptionService;

import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/veterinarians/me/prescriptions")
@PreAuthorize("hasRole('VETERINARIAN')")
public class VeterinarianPrescriptionController {

    private final VeterinarianPrescriptionService
            prescriptionService;

    public VeterinarianPrescriptionController(
            VeterinarianPrescriptionService prescriptionService) {

        this.prescriptionService = prescriptionService;
    }

    // CREATE PRESCRIPTION

    @PostMapping("/record/{recordId}")
    public ResponseEntity<Prescription> createPrescription(
            @PathVariable Long recordId,
            @RequestBody PrescriptionRequest request) {

        return ResponseEntity
                .status(HttpStatus.CREATED)
                .cacheControl(CacheControl.noStore())
                .body(prescriptionService.createPrescription(
                        recordId,
                        request));
    }

    // UPDATE PRESCRIPTION

    @PutMapping("/record/{recordId}/{prescriptionId}")
    public ResponseEntity<Prescription> updatePrescription(
            @PathVariable Long recordId,
            @PathVariable Long prescriptionId,
            @RequestBody PrescriptionRequest request) {

        return ResponseEntity
                .ok()
                .cacheControl(CacheControl.noStore())
                .body(prescriptionService.updatePrescription(
                        recordId,
                        prescriptionId,
                        request));
    }

    // GET PRESCRIPTIONS BY MEDICAL RECORD

    @GetMapping("/record/{recordId}")
    public ResponseEntity<List<Prescription>>
            getRecordPrescriptions(
                    @PathVariable Long recordId) {

        return ResponseEntity
                .ok()
                .cacheControl(CacheControl.noStore())
                .body(prescriptionService
                        .getRecordPrescriptions(recordId));
    }

    // GET PATIENT PRESCRIPTIONS

    @GetMapping("/animal/{animalId}")
    public ResponseEntity<List<Prescription>>
            getPatientPrescriptions(
                    @PathVariable Long animalId) {

        return ResponseEntity
                .ok()
                .cacheControl(CacheControl.noStore())
                .body(prescriptionService
                        .getPatientPrescriptions(animalId));
    }

    // GET PRESCRIPTION AUDIT HISTORY

    @GetMapping("/{prescriptionId}/audit")
    public ResponseEntity<List<PrescriptionAudit>>
            getAuditHistory(
                    @PathVariable Long prescriptionId) {

        return ResponseEntity
                .ok()
                .cacheControl(CacheControl.noStore())
                .body(prescriptionService
                        .getAuditHistory(prescriptionId));
    }
}
