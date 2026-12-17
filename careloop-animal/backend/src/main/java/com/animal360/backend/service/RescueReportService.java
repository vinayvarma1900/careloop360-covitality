
package com.animal360.backend.service;

import com.animal360.backend.entity.RescueReport;
import com.animal360.backend.repository.RescueReportRepository;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Optional;

@Service
public class RescueReportService {

    private final RescueReportRepository rescueReportRepository;

    public RescueReportService(RescueReportRepository rescueReportRepository) {
        this.rescueReportRepository = rescueReportRepository;
    }

    public List<RescueReport> getAllReports() {
        return rescueReportRepository.findAll();
    }

    public List<RescueReport> getReportsByUser(Long userId) {
        return rescueReportRepository.findByReportedBy(userId);
    }

    public Optional<RescueReport> getReportById(Long rescueId) {
        return rescueReportRepository.findById(rescueId);
    }

    public RescueReport createReport(RescueReport report) {
        return rescueReportRepository.save(report);
    }

    public RescueReport updateReport(RescueReport report) {
        return rescueReportRepository.save(report);
    }

    public void deleteReport(Long rescueId) {
        rescueReportRepository.deleteById(rescueId);
    }
}
