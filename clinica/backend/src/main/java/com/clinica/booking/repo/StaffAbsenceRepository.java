package com.clinica.booking.repo;
import com.clinica.booking.domain.StaffAbsence;
import java.time.LocalDate;
import java.util.List;
import org.springframework.data.jpa.repository.*;
public interface StaffAbsenceRepository extends JpaRepository<StaffAbsence,Long> {
 @EntityGraph(attributePaths="staff") List<StaffAbsence> findByDateBetweenOrderByDateAscStartAsc(LocalDate from,LocalDate to);
 List<StaffAbsence> findByDate(LocalDate date);
}
