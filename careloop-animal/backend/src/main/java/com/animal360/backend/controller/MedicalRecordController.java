package com.animal360.backend.controller;

import com.animal360.backend.entity.MedicalRecord;
import com.animal360.backend.service.MedicalRecordService;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@RestController
@RequestMapping("/api/medical-records")
public class MedicalRecordController {

    private final MedicalRecordService medicalRecordService;

    public MedicalRecordController(
            MedicalRecordService medicalRecordService) {

        this.medicalRecordService = medicalRecordService;
    }

    // GET ALL RECORDS FOR AN ANIMAL
    @GetMapping("/animal/{animalId}")
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    public List<MedicalRecord> getRecordsByAnimal(
            @PathVariable Long animalId) {

        return medicalRecordService.getRecordsByAnimal(animalId);
    }

    // GET SINGLE MEDICAL RECORD
    @GetMapping("/{recordId}")
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    public MedicalRecord getRecordById(
            @PathVariable Long recordId) {

        return medicalRecordService.getRecordById(recordId);
    }

    // CREATE PERSONAL MEDICAL RECORD
    @PostMapping
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    public MedicalRecord createRecord(
            @RequestBody MedicalRecord record) {

        if (record.getRecordId() != null) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Record ID must not be supplied when creating a record");
        }

        return medicalRecordService.saveRecord(record);
    }

    // UPDATE PERSONAL MEDICAL RECORD
    @PutMapping("/{recordId}")
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    public MedicalRecord updateRecord(
            @PathVariable Long recordId,
            @RequestBody MedicalRecord updatedRecord) {

        if (updatedRecord.getRecordId() != null &&
                !recordId.equals(updatedRecord.getRecordId())) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Medical record ID mismatch");
        }

        return medicalRecordService.updatePersonalRecord(
                recordId,
                updatedRecord);
    }

    // DELETE PERSONAL RECORD - ADMIN ONLY
    @DeleteMapping("/{recordId}")
    @PreAuthorize("hasRole('ADMIN')")
    public String deleteRecord(
            @PathVariable Long recordId) {

        medicalRecordService.deleteRecord(recordId);

        return "Medical record deleted successfully: "
                + recordId;
    }
}