package com.clinica.booking.web;

import com.clinica.booking.domain.*;
import com.clinica.booking.service.CampaignService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
public class CampaignController {
    public record Offer(Long id, Long treatmentId, String name, String description, String imageUrl, int priceCents,
            int durationMinutes, boolean active, boolean available, BigDecimal discountPercentage, int promotionalPriceCents, int displayOrder) {
        static Offer of(CampaignOffer offer) {
            var t=offer.getTreatment();
            return new Offer(offer.getId(),t.getId(),t.getName(),t.getDescription(),t.getImageUrl(),t.getPriceCents(),t.getDurationMinutes(),
                    t.isActive(),CampaignService.available(t),offer.getDiscountPercentage(),offer.getPromotionalPriceCents(),offer.getDisplayOrder());
        }
    }
    public record CampaignData(Long id, String internalName, String title, String description, String imageUrl,
            LocalDate startsOn, LocalDate endsOn, boolean active, String ctaText, int displayOrder, List<Long> offerIds, List<Offer> offers) {
        static CampaignData of(Campaign c) {
            return new CampaignData(c.getId(),c.getInternalName(),c.getTitle(),c.getDescription(),c.getImageUrl(),c.getStartsOn(),c.getEndsOn(),c.isActive(),
                    c.getCtaLabel(),c.getSortOrder(),c.getOffers().stream().map(o->o.getTreatment().getId()).toList(),c.getOffers().stream().map(Offer::of).toList());
        }
    }
    public record PublicCampaign(Long id, String title, String description, String imageUrl,
            LocalDate startsOn, LocalDate endsOn, String ctaText, int displayOrder, List<Offer> offers) {
        static PublicCampaign of(Campaign c) {
            return new PublicCampaign(c.getId(),c.getTitle(),c.getDescription(),c.getImageUrl(),c.getStartsOn(),c.getEndsOn(),c.getCtaLabel(),c.getSortOrder(),
                    c.getOffers().stream().filter(CampaignService::availableOffer).map(Offer::of).toList());
        }
    }
    public record OfferInput(@NotNull Long treatmentId,
            @NotNull @DecimalMin(value="0",inclusive=false) @DecimalMax("100") @Digits(integer=3,fraction=2) BigDecimal discountPercentage,
            @Min(0) @Max(2) int displayOrder) {}
    public record Payload(@NotBlank @Size(max=160) String internalName, @NotBlank @Size(max=160) String title,
            @Size(max=500) String description, @Size(max=500) String imageUrl,
            LocalDate startsOn, LocalDate endsOn, boolean active,
            @Size(max=3) List<@NotNull Long> offerIds,
            @Size(min=1,max=3) List<@NotNull @Valid OfferInput> offers,
            @Size(max=80) String ctaText, @Min(0) int displayOrder) {}
    public record ActivePatch(@NotNull Boolean active) {}
    private final CampaignService service;
    public CampaignController(CampaignService service) { this.service=service; }
    @GetMapping("/campaigns") @Transactional(readOnly=true)
    public List<PublicCampaign> current() { return service.current().stream().map(PublicCampaign::of).toList(); }
    @GetMapping("/owner/campaigns") @Transactional(readOnly=true)
    public List<CampaignData> all() { return service.all().stream().map(CampaignData::of).toList(); }
    @PostMapping("/owner/campaigns") @ResponseStatus(HttpStatus.CREATED) @Transactional
    public CampaignData create(@Valid @RequestBody Payload payload) { return CampaignData.of(service.save(null,payload)); }
    @PutMapping("/owner/campaigns/{id}") @Transactional
    public CampaignData update(@PathVariable long id,@Valid @RequestBody Payload payload) { return CampaignData.of(service.save(id,payload)); }
    @PatchMapping("/owner/campaigns/{id}") @Transactional
    public CampaignData active(@PathVariable long id,@Valid @RequestBody ActivePatch payload) { return CampaignData.of(service.setActive(id,payload.active())); }
    @DeleteMapping("/owner/campaigns/{id}") @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable long id) { service.delete(id); }
}
