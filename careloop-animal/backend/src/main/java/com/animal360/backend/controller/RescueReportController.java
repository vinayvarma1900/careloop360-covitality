
package com.animal360.backend.controller;

import com.animal360.backend.entity.RescueReport;
import com.animal360.backend.entity.User;
import com.animal360.backend.service.CurrentUserService;
import com.animal360.backend.service.RescueReportService;

import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@RestController
@RequestMapping("/api/rescue-reports")
public class RescueReportController {

    private final RescueReportService rescueReportService;
    private final CurrentUserService currentUserService;

    public RescueReportController(
            RescueReportService rescueReportService,
            CurrentUserService currentUserService) {

        this.rescueReportService = rescueReportService;
        this.currentUserService = currentUserService;
    }

    // SUBMIT A RESCUE REPORT
    @PostMapping
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    public RescueReport createReport(@RequestBody RescueReport report) {

        if (report.getSpeciesId() == null ||
                report.getAnimalDescription() == null ||
                report.getAnimalDescription().isBlank() ||
                report.getLocation() == null ||
                report.getLocation().isBlank()) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Species, animal description and location are required");
        }

        User currentUser = currentUserService.getCurrentUser();

        report.setReportedBy(currentUser.getUserId());
        report.setStatus("REPORTED");

        return rescueReportService.createReport(report);
    }

    // VIEW OWN RESCUE REPORTS - OWNER AND ADMIN
    @GetMapping("/mine")
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    public List<RescueReport> getMyReports() {

        User currentUser = currentUserService.getCurrentUser();

        return rescueReportService.getReportsByUser(
                currentUser.getUserId());
    }

    // VIEW ALL RESCUE REPORTS - ADMIN ONLY
    @GetMapping
    @PreAuthorize("hasRole('ADMIN')")
    public List<RescueReport> getAllReports() {

        return rescueReportService.getAllReports();
    }

    // VIEW A SINGLE RESCUE REPORT
    @GetMapping("/{rescueId}")
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    public RescueReport getReportById(
            @PathVariable Long rescueId) {

        RescueReport report = rescueReportService
                .getReportById(rescueId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Rescue report not found"));

        checkReportAccess(report);

        return report;
    }

    // UPDATE RESCUE REPORT - ADMIN ONLY
    @PutMapping("/{rescueId}")
    @PreAuthorize("hasRole('ADMIN')")
    public RescueReport updateReport(
            @PathVariable Long rescueId,
            @RequestBody RescueReport updatedReport) {

        RescueReport existingReport = rescueReportService
                .getReportById(rescueId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Rescue report not found"));

        existingReport.setUrgencyLevel(updatedReport.getUrgencyLevel());
        existingReport.setStatus(updatedReport.getStatus());
        existingReport.setLocation(updatedReport.getLocation());
        existingReport.setContactNumber(updatedReport.getContactNumber());
        existingReport.setImageUrl(updatedReport.getImageUrl());
        existingReport.setAnimalDescription(
                updatedReport.getAnimalDescription());

        return rescueReportService.updateReport(existingReport);
    }

    // DELETE RESCUE REPORT - ADMIN ONLY
    @DeleteMapping("/{rescueId}")
    @PreAuthorize("hasRole('ADMIN')")
    public String deleteReport(@PathVariable Long rescueId) {

        rescueReportService.getReportById(rescueId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Rescue report not found"));

        rescueReportService.deleteReport(rescueId);

        return "Rescue report deleted successfully";
    }

    // CHECK REPORT OWNERSHIP
    private void checkReportAccess(RescueReport report) {

        User currentUser = currentUserService.getCurrentUser();

        if ("OWNER".equals(currentUser.getRole()) &&
                !currentUser.getUserId().equals(report.getReportedBy())) {

            throw new AccessDeniedException(
                    "You cannot access another user's rescue report");
        }
    }
}
