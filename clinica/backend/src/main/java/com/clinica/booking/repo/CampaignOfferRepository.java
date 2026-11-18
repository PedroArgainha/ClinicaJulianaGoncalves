package com.clinica.booking.repo;

import com.clinica.booking.domain.CampaignOffer;
import java.util.Optional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CampaignOfferRepository extends JpaRepository<CampaignOffer,Long> {
    @EntityGraph(attributePaths={"campaign","treatment","treatment.qualifiedStaff"})
    Optional<CampaignOffer> findWithCampaignById(Long id);
}
