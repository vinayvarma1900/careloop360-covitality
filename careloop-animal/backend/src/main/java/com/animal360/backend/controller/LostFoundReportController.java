
package com.animal360.backend.controller;

import com.animal360.backend.entity.LostFoundReport;
import com.animal360.backend.entity.User;
import com.animal360.backend.service.LostFoundReportService;
import com.animal360.backend.service.CurrentUserService;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.web.bind.annotation.*;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Set;

@RestController
@RequestMapping("/api/lost-found")
public class LostFoundReportController {

    private final LostFoundReportService reportService;
    private final CurrentUserService currentUserService;

    private static final Set<String> ALLOWED_TYPES = Set.of(
            "LOST", "FOUND"
    );

    private static final Set<String> ALLOWED_STATUSES = Set.of(
            "ACTIVE", "MATCHED", "REUNITED", "CLOSED"
    );

    public LostFoundReportController(
            LostFoundReportService reportService,
            CurrentUserService currentUserService) {

        this.reportService = reportService;
        this.currentUserService = currentUserService;
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    public List<LostFoundReport> getActiveReports() {
        return reportService.getActiveReports();
    }

    @GetMapping("/mine")
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    public List<LostFoundReport> getMyReports() {

        User currentUser = currentUserService.getCurrentUser();

        return reportService.getReportsByUser(
                currentUser.getUserId());
    }

    @GetMapping("/type/{reportType}")
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    public List<LostFoundReport> getReportsByType(
            @PathVariable String reportType) {

        if (!ALLOWED_TYPES.contains(reportType)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Invalid report type");
        }

        return reportService.getActiveReportsByType(reportType);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    public LostFoundReport createReport(
            @RequestBody LostFoundReport report) {

        if (report.getSpeciesId() == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Species is required");
        }

        if (report.getReportType() == null ||
                !ALLOWED_TYPES.contains(report.getReportType())) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Report type must be LOST or FOUND");
        }

        if (report.getDescription() == null ||
                report.getDescription().isBlank()) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Description is required");
        }

        if (report.getLastSeenLocation() == null ||
                report.getLastSeenLocation().isBlank()) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Location is required");
        }

        User currentUser = currentUserService.getCurrentUser();

        report.setReportId(null);
        report.setReportedBy(currentUser.getUserId());
        report.setReportStatus("ACTIVE");
        report.setCreatedAt(null);

        return reportService.createReport(report);
    }

    @PutMapping("/{reportId}/status")
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    public LostFoundReport updateReportStatus(
            @PathVariable Long reportId,
            @RequestParam String status) {

        if (!ALLOWED_STATUSES.contains(status)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Invalid report status");
        }

        LostFoundReport report = reportService
                .getReportById(reportId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Report not found"));

        checkOwnership(report);

        report.setReportStatus(status);

        return reportService.updateReport(report);
    }

    @DeleteMapping("/{reportId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    public void deleteReport(@PathVariable Long reportId) {

        LostFoundReport report = reportService
                .getReportById(reportId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Report not found"));

        checkOwnership(report);

        reportService.deleteReport(reportId);
    }

    private void checkOwnership(LostFoundReport report) {

        User currentUser = currentUserService.getCurrentUser();

        boolean isAdmin = "ADMIN".equals(currentUser.getRole());

        boolean isOwner = currentUser.getUserId()
                .equals(report.getReportedBy());

        if (!isAdmin && !isOwner) {
            throw new AccessDeniedException(
                    "You cannot modify another user's report");
        }
    }
}
