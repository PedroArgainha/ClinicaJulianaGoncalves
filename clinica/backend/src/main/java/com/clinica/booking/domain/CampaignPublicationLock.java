package com.clinica.booking.domain;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "campaign_publication_lock")
public class CampaignPublicationLock {
    @Id private Integer id;
}
