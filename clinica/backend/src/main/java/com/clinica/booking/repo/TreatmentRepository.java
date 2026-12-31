package com.clinica.booking.repo;

import com.clinica.booking.domain.Treatment;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface TreatmentRepository extends JpaRepository<Treatment, Long> {

    @EntityGraph(attributePaths = {"qualifiedStaff", "category"})
    @Query("select distinct t from Treatment t left join t.qualifiedStaff s where t.active = true and (t.withoutStaff = true or s.active = true) order by t.id asc")
    List<Treatment> findByActiveTrueAndStaffActiveTrueOrderByIdAsc();

    @EntityGraph(attributePaths = {"qualifiedStaff", "category"})
    List<Treatment> findByRemovedFalseOrderByIdAsc();

    @EntityGraph(attributePaths = {"qualifiedStaff", "category"})
    Optional<Treatment> findWithStaffById(Long id);
}
