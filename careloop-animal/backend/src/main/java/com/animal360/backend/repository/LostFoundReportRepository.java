
package com.animal360.backend.repository;

import com.animal360.backend.entity.LostFoundReport;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface LostFoundReportRepository
        extends JpaRepository<LostFoundReport, Long> {

    List<LostFoundReport> findByReportedBy(Long reportedBy);

    List<LostFoundReport> findByReportType(String reportType);

    List<LostFoundReport> findByReportStatus(String reportStatus);

    List<LostFoundReport> findBySpeciesId(Long speciesId);

    List<LostFoundReport> findByReportTypeAndReportStatus(
            String reportType, String reportStatus);

    List<LostFoundReport> findAllByOrderByCreatedAtDesc();
}
