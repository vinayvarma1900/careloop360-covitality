
package com.animal360.backend.service;

import com.animal360.backend.entity.LostFoundReport;
import com.animal360.backend.repository.LostFoundReportRepository;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Optional;

@Service
public class LostFoundReportService {

    private final LostFoundReportRepository repository;

    public LostFoundReportService(
            LostFoundReportRepository repository) {
        this.repository = repository;
    }

    public List<LostFoundReport> getAllReports() {
        return repository.findAllByOrderByCreatedAtDesc();
    }

    public Optional<LostFoundReport> getReportById(Long reportId) {
        return repository.findById(reportId);
    }

    public List<LostFoundReport> getReportsByUser(Long userId) {
        return repository.findByReportedBy(userId);
    }

    public List<LostFoundReport> getReportsByType(String reportType) {
        return repository.findByReportType(reportType);
    }

    public List<LostFoundReport> getReportsBySpecies(Long speciesId) {
        return repository.findBySpeciesId(speciesId);
    }

    public List<LostFoundReport> getActiveReports() {
        return repository.findByReportStatus("ACTIVE");
    }

    public List<LostFoundReport> getActiveReportsByType(String reportType) {
        return repository.findByReportTypeAndReportStatus(
                reportType, "ACTIVE");
    }

    public LostFoundReport createReport(LostFoundReport report) {
        return repository.save(report);
    }

    public LostFoundReport updateReport(LostFoundReport report) {
        return repository.save(report);
    }

    public void deleteReport(Long reportId) {
        repository.deleteById(reportId);
    }
}
