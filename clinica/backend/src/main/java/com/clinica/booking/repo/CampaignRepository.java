package com.clinica.booking.repo;
import com.clinica.booking.domain.Campaign;
import java.time.LocalDate;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface CampaignRepository extends JpaRepository<Campaign, Long> {
  List<Campaign> findAllByOrderBySortOrderAscIdAsc();
  @Query("select c from Campaign c where c.active = true and (c.startsOn is null or c.startsOn <= :today) and (c.endsOn is null or c.endsOn >= :today) order by c.sortOrder asc, c.id asc")
  List<Campaign> activeOn(@Param("today") LocalDate today);
}
