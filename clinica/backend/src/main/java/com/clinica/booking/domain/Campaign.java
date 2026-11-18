package com.clinica.booking.domain;

import jakarta.persistence.*;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "campaigns")
public class Campaign {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @Column(name = "internal_name", nullable = false, length = 160) private String internalName;
    @Column(nullable = false, length = 160) private String title;
    @OneToMany(mappedBy = "campaign", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("displayOrder ASC")
    private List<CampaignOffer> offers = new ArrayList<>();
    @Column(length = 2000) private String description;
    @Column(name = "image_url", length = 500) private String imageUrl;
    @Column(name = "image_alt", length = 200) private String imageAlt;
    @Column(name = "cta_label", length = 80) private String ctaLabel;
    @Column(name = "cta_target", length = 500) private String ctaTarget;
    @Column(name = "campaign_type", nullable = false, length = 30) private String campaignType = "INSTITUTIONAL";
    @Column(name = "starts_on") private LocalDate startsOn;
    @Column(name = "ends_on") private LocalDate endsOn;
    @Column(nullable = false) private boolean active;
    @Column(name = "sort_order", nullable = false) private int sortOrder;
    public Long getId(){return id;}
    public String getInternalName(){return internalName;} public void setInternalName(String v){internalName=v;}
    public List<CampaignOffer> getOffers(){return offers;}
    public String getTitle(){return title;} public void setTitle(String v){title=v;}
    public String getDescription(){return description;} public void setDescription(String v){description=v;}
    public String getImageUrl(){return imageUrl;} public void setImageUrl(String v){imageUrl=v;}
    public String getImageAlt(){return imageAlt;} public void setImageAlt(String v){imageAlt=v;}
    public String getCtaLabel(){return ctaLabel;} public void setCtaLabel(String v){ctaLabel=v;}
    public String getCtaTarget(){return ctaTarget;} public void setCtaTarget(String v){ctaTarget=v;}
    public String getCampaignType(){return campaignType;} public void setCampaignType(String v){campaignType=v;}
    public LocalDate getStartsOn(){return startsOn;} public void setStartsOn(LocalDate v){startsOn=v;}
    public LocalDate getEndsOn(){return endsOn;} public void setEndsOn(LocalDate v){endsOn=v;}
    public boolean isActive(){return active;} public void setActive(boolean v){active=v;}
    public int getSortOrder(){return sortOrder;} public void setSortOrder(int v){sortOrder=v;}
}
