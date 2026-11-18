package com.clinica.booking.service;

import com.clinica.booking.config.AppProperties;
import com.clinica.booking.domain.*;
import com.clinica.booking.repo.*;
import com.clinica.booking.web.ApiException;
import com.clinica.booking.web.CampaignController.Payload;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import java.time.Clock;
import java.time.LocalDate;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class CampaignService {
    private final CampaignRepository campaigns;
    private final TreatmentRepository treatments;
    private final StaffRepository staff;
    private final ImageAssetRepository images;
    private final EntityManager em;
    private final AppProperties properties;
    private final Clock clock;
    public CampaignService(CampaignRepository campaigns, TreatmentRepository treatments, StaffRepository staff,
            ImageAssetRepository images, EntityManager em, AppProperties properties, Clock clock) {
        this.campaigns=campaigns;this.treatments=treatments;this.staff=staff;this.images=images;
        this.em=em;this.properties=properties;this.clock=clock;
    }
    public static boolean available(Treatment treatment) {
        return treatment.isActive() && treatment.getQualifiedStaff().stream().anyMatch(Staff::isActive);
    }
    public static boolean availableOffer(CampaignOffer offer) {
        return available(offer.getTreatment()) && offer.getTreatment().getPriceCents()>0 && offer.getDiscountPercentage().signum()>0;
    }
    @Transactional(readOnly=true)
    public List<Campaign> all() { return campaigns.findAllByOrderBySortOrderAscIdAsc(); }
    @Transactional(readOnly=true)
    public List<Campaign> current() {
        LocalDate today=LocalDate.ofInstant(clock.instant(),properties.zone());
        return campaigns.activeOn(today).stream()
                .filter(c->c.getImageUrl()!=null && !c.getImageUrl().isBlank() && c.getOffers().stream().anyMatch(CampaignService::availableOffer))
                .limit(1).toList();
    }
    private void lockPublication() {
        if(em.find(CampaignPublicationLock.class,1,LockModeType.PESSIMISTIC_WRITE)==null)
            throw new IllegalStateException("Campaign publication lock missing");
    }
    private Campaign find(long id) {
        return campaigns.findById(id).orElseThrow(()->new ApiException(HttpStatus.NOT_FOUND,"Campanha não encontrada."));
    }
    @Transactional
    public Campaign save(Long id, Payload payload) {
        lockPublication();
        staff.lockAllForBooking();
        Campaign campaign=id==null?new Campaign():find(id);
        var inputs=payload.offers()==null?List.<com.clinica.booking.web.CampaignController.OfferInput>of():payload.offers().stream()
                .sorted(Comparator.comparingInt(com.clinica.booking.web.CampaignController.OfferInput::displayOrder)).toList();
        List<Long> ids=inputs.stream().map(com.clinica.booking.web.CampaignController.OfferInput::treatmentId).toList();
        if(inputs.isEmpty() || inputs.size()>3 || new HashSet<>(ids).size()!=ids.size())
            throw new ApiException(HttpStatus.BAD_REQUEST,"Escolha entre uma e três ofertas diferentes, com os respetivos descontos.");
        for(int index=0;index<inputs.size();index++) {
            if(inputs.get(index).displayOrder()!=index) throw new ApiException(HttpStatus.BAD_REQUEST,"Verifique a ordem das ofertas.");
        }
        Map<Long,Treatment> byId=new HashMap<>();
        treatments.findAllById(ids).forEach(t->byId.put(t.getId(),t));
        if(byId.size()!=ids.size()) throw new ApiException(HttpStatus.BAD_REQUEST,"Uma das ofertas já não existe. Escolha outro serviço.");
        List<CampaignOffer> offers=new ArrayList<>();
        for(var input:inputs) {
            Treatment treatment=byId.get(input.treatmentId());
            if(!available(treatment) || treatment.getPriceCents()<=0) throw new ApiException(HttpStatus.BAD_REQUEST,"Escolha serviços disponíveis com preço definido.");
            offers.add(new CampaignOffer(campaign,treatment,input.discountPercentage(),input.displayOrder()));
        }
        String image=ImageReferences.clean(payload.imageUrl());
        validateDates(payload.startsOn(),payload.endsOn());
        if(payload.active()) validatePublication(id,payload.startsOn(),payload.endsOn(),image,offers);
        campaign.setInternalName(payload.internalName().trim());
        campaign.setTitle(payload.title().trim());
        campaign.setDescription(payload.description()==null?null:payload.description().trim());
        campaign.setImageUrl(image);
        campaign.setImageAlt(payload.title().trim());
        campaign.setStartsOn(payload.startsOn());campaign.setEndsOn(payload.endsOn());
        campaign.setActive(payload.active());
        campaign.setCtaLabel(payload.ctaText()==null || payload.ctaText().isBlank()?"Ver ofertas":payload.ctaText().trim());
        campaign.setSortOrder(payload.displayOrder());
        // Eliminar as posições antigas antes de reordenar evita conflitos de unicidade.
        if(id!=null) { campaign.getOffers().clear();em.flush(); }
        campaign.getOffers().addAll(offers);
        return campaigns.saveAndFlush(campaign);
    }
    @Transactional
    public Campaign setActive(long id, boolean active) {
        lockPublication();staff.lockAllForBooking();
        Campaign campaign=find(id);
        if(active) validatePublication(id,campaign.getStartsOn(),campaign.getEndsOn(),campaign.getImageUrl(),campaign.getOffers());
        campaign.setActive(active);
        return campaigns.saveAndFlush(campaign);
    }
    @Transactional
    public void delete(long id) {
        lockPublication();staff.lockAllForBooking();campaigns.delete(find(id));
    }
    private void validateDates(LocalDate from, LocalDate to) {
        if(from!=null && to!=null && to.isBefore(from)) throw new ApiException(HttpStatus.BAD_REQUEST,"A data de fim deve ser igual ou posterior à data de início.");
    }
    private void validatePublication(Long id, LocalDate from, LocalDate to, String image, List<CampaignOffer> offers) {
        validateDates(from,to);
        if(from==null || to==null) throw new ApiException(HttpStatus.BAD_REQUEST,"Defina a data de início e a data de fim para ativar a campanha.");
        if(image==null || image.isBlank()) throw new ApiException(HttpStatus.BAD_REQUEST,"Escolha uma imagem para o banner antes de ativar a campanha.");
        if(image.startsWith("/api/images/")) {
            try {
                if(!images.existsById(UUID.fromString(image.substring("/api/images/".length())))) throw new IllegalArgumentException();
            } catch(IllegalArgumentException e) { throw new ApiException(HttpStatus.BAD_REQUEST,"A imagem do banner não está disponível. Carregue outra imagem."); }
        }
        if(offers.isEmpty() || offers.stream().anyMatch(o->!availableOffer(o)))
            throw new ApiException(HttpStatus.BAD_REQUEST,"Escolha entre uma e três ofertas disponíveis antes de ativar a campanha.");
        if(campaigns.overlapping(from,to,id)>0)
            throw new ApiException(HttpStatus.CONFLICT,"Já existe uma campanha ativa nesse período. Ajuste as datas ou desative a outra campanha.");
    }
}
