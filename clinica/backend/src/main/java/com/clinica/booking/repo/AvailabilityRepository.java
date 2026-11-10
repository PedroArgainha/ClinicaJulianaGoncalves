package com.clinica.booking.repo;

import com.clinica.booking.domain.Availability;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface AvailabilityRepository extends JpaRepository<Availability, Long> {

    List<Availability> findByStaffIdAndDayOfWeek(Long staffId, int dayOfWeek);

    List<Availability> findByStaffIdOrderByDayOfWeekAscStartTimeAsc(Long staffId);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("delete from Availability a where a.staff.id = :staffId")
    void deleteAllForStaff(@Param("staffId") Long staffId);
}
