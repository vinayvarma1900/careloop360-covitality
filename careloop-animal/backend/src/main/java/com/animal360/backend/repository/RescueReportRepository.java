
package com.animal360.backend.repository;

import com.animal360.backend.entity.RescueReport;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface RescueReportRepository extends JpaRepository<RescueReport, Long> {

    List<RescueReport> findByReportedBy(Long reportedBy);

}
