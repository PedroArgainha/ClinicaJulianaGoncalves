package com.clinica.booking.repo;
import com.clinica.booking.domain.Campaign;
import java.time.LocalDate;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface CampaignRepository extends JpaRepository<Campaign, Long> {
  @EntityGraph(attributePaths = {"offers", "offers.treatment", "offers.treatment.qualifiedStaff", "offers.treatment.category"})
  List<Campaign> findAllByOrderBySortOrderAscIdAsc();
  @EntityGraph(attributePaths = {"offers", "offers.treatment", "offers.treatment.qualifiedStaff", "offers.treatment.category"})
  @Query("select c from Campaign c where c.active = true and c.startsOn <= :today and c.endsOn >= :today order by c.sortOrder asc, c.id asc")
  List<Campaign> activeOn(@Param("today") LocalDate today);
  @Query("select count(c) from Campaign c where c.active = true and (:exclude is null or c.id <> :exclude) and c.startsOn <= :to and c.endsOn >= :from")
  long overlapping(@Param("from") LocalDate from, @Param("to") LocalDate to, @Param("exclude") Long exclude);
}
