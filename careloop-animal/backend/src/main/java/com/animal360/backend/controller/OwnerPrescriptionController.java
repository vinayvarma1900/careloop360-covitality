
package com.animal360.backend.controller;

import com.animal360.backend.dto.OwnerPrescriptionResponse;
import com.animal360.backend.service.OwnerPrescriptionService;

import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/owners/me/prescriptions")
@PreAuthorize("hasRole('OWNER')")
public class OwnerPrescriptionController {

    private final OwnerPrescriptionService prescriptionService;

    public OwnerPrescriptionController(
            OwnerPrescriptionService prescriptionService) {

        this.prescriptionService = prescriptionService;
    }

    // GET PRESCRIPTIONS BY ANIMAL

    @GetMapping("/animal/{animalId}")
    public ResponseEntity<List<OwnerPrescriptionResponse>>
            getAnimalPrescriptions(
                    @PathVariable Long animalId) {

        return ResponseEntity
                .ok()
                .cacheControl(CacheControl.noStore())
                .body(prescriptionService
                        .getAnimalPrescriptions(animalId));
    }

    // GET PRESCRIPTIONS BY MEDICAL RECORD

    @GetMapping("/record/{recordId}")
    public ResponseEntity<List<OwnerPrescriptionResponse>>
            getRecordPrescriptions(
                    @PathVariable Long recordId) {

        return ResponseEntity
                .ok()
                .cacheControl(CacheControl.noStore())
                .body(prescriptionService
                        .getRecordPrescriptions(recordId));
    }
}
