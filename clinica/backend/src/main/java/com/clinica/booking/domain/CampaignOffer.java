package com.clinica.booking.domain;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.math.RoundingMode;

@Entity
@Table(name = "campaign_offers")
public class CampaignOffer {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "campaign_id", nullable = false) private Campaign campaign;
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "treatment_id", nullable = false) private Treatment treatment;
    @Column(name = "offer_order", nullable = false) private int displayOrder;
    @Column(name = "discount_percentage", nullable = false, precision = 5, scale = 2) private BigDecimal discountPercentage;
    protected CampaignOffer() {}
    public CampaignOffer(Campaign campaign, Treatment treatment, BigDecimal discount, int order) {
        this.campaign=campaign;this.treatment=treatment;this.discountPercentage=discount;this.displayOrder=order;
    }
    public Long getId(){return id;}
    public Campaign getCampaign(){return campaign;}
    public Treatment getTreatment(){return treatment;}
    public BigDecimal getDiscountPercentage(){return discountPercentage;}
    public int getDisplayOrder(){return displayOrder;}
    public static int discountedPrice(int originalCents, BigDecimal discount) {
        return BigDecimal.valueOf(originalCents).multiply(BigDecimal.valueOf(100).subtract(discount))
                .divide(BigDecimal.valueOf(100),0,RoundingMode.HALF_UP).intValueExact();
    }
    public int getPromotionalPriceCents(){return discountedPrice(treatment.getPriceCents(),discountPercentage);}
}
