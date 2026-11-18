package com.clinica.booking.service;

import com.clinica.booking.config.AppProperties;
import com.clinica.booking.domain.*;
import com.clinica.booking.repo.CampaignOfferRepository;
import com.clinica.booking.repo.TreatmentRepository;
import com.clinica.booking.web.ApiException;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class BookingPricingService {
    public record Quote(int originalPriceCents, int priceCents, BigDecimal discountPercentage, Long campaignId,
            Long campaignOfferId, String campaignTitle, LocalDate promotionStartsOn, LocalDate promotionEndsOn) {
        public void recordOn(Booking booking) {
            booking.recordPrice(originalPriceCents,priceCents,discountPercentage,campaignId,campaignOfferId,campaignTitle,promotionStartsOn,promotionEndsOn);
        }
    }
    private final CampaignOfferRepository offers;
    private final TreatmentRepository treatments;
    private final AppProperties properties;
    private final Clock clock;
    public BookingPricingService(CampaignOfferRepository offers,TreatmentRepository treatments,AppProperties properties,Clock clock) {
        this.offers=offers;this.treatments=treatments;this.properties=properties;this.clock=clock;
    }
    @Transactional(readOnly=true)
    public Quote quote(Long treatmentId, Long offerId, LocalDate treatmentDate) {
        Treatment treatment=treatments.findWithStaffById(treatmentId).filter(CampaignService::available)
                .orElseThrow(()->new ApiException(HttpStatus.NOT_FOUND,"Serviço indisponível."));
        return quote(treatment,offerId,treatmentDate);
    }
    /** A oferta é sempre validada de novo na transação que grava a reserva. */
    public Quote quote(Treatment treatment, Long offerId, LocalDate treatmentDate) {
        if(offerId==null) return new Quote(treatment.getPriceCents(),treatment.getPriceCents(),BigDecimal.ZERO,null,null,null,null,null);
        CampaignOffer offer=offers.findWithCampaignById(offerId)
                .orElseThrow(()->new ApiException(HttpStatus.CONFLICT,"Esta oferta já não está disponível. Consulte novamente as campanhas."));
        Campaign campaign=offer.getCampaign();
        LocalDate today=LocalDate.ofInstant(clock.instant(),properties.zone());
        if(!offer.getTreatment().getId().equals(treatment.getId()) || !CampaignService.available(treatment)
                || !campaign.isActive() || campaign.getStartsOn()==null || campaign.getEndsOn()==null
                || today.isBefore(campaign.getStartsOn()) || today.isAfter(campaign.getEndsOn())
                || offer.getDiscountPercentage().signum()<=0 || treatment.getPriceCents()<=0) {
            throw new ApiException(HttpStatus.CONFLICT,"Esta oferta já não está disponível para o serviço selecionado.");
        }
        if(treatmentDate!=null && (treatmentDate.isBefore(campaign.getStartsOn()) || treatmentDate.isAfter(campaign.getEndsOn())))
            throw new ApiException(HttpStatus.CONFLICT,"O tratamento tem de ocorrer entre "+campaign.getStartsOn()+" e "+campaign.getEndsOn()+" para beneficiar desta oferta.");
        return new Quote(treatment.getPriceCents(),offer.getPromotionalPriceCents(),offer.getDiscountPercentage(),campaign.getId(),offer.getId(),campaign.getTitle(),campaign.getStartsOn(),campaign.getEndsOn());
    }
}
