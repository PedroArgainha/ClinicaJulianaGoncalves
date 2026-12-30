package com.clinica.booking.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.Instant;

@Entity
@Table(name = "bookings")
public class Booking {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "treatment_id", nullable = false)
    private Treatment treatment;

    /** Campo legado, apenas para consultar histórico anterior à migração; novas reservas não têm atribuição. */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "staff_id")
    private Staff staff;

    @Column(name = "starts_at", nullable = false)
    private Instant startsAt;

    @Column(name = "ends_at", nullable = false)
    private Instant endsAt;

    @Column(name = "customer_name", nullable = false)
    private String customerName;

    @Column(name = "customer_email")
    private String customerEmail;

    @Column(name = "customer_phone")
    private String customerPhone;

    @Column(length=2000)
    private String notes;
    public String getNotes(){return notes;}
    public void setNotes(String value){notes=value;}

    @Column(name = "reminder_requested", nullable = false)
    private boolean reminderRequested;

    public String getCustomerPhone() {return customerPhone;}
    public void setCustomerPhone(String v){customerPhone=v;}
    public boolean isReminderRequested(){return reminderRequested;}
    public void setReminderRequested(boolean v){reminderRequested=v;}

    /** Quando enviar o lembrete; null se não foi pedido, já saiu ou a marcação foi feita a menos de 24 horas. */
    @Column(name = "reminder_due_at")
    private Instant reminderDueAt;
    public Instant getReminderDueAt(){return reminderDueAt;}
    public void clearReminder(){reminderDueAt=null;}
    public void scheduleReminder(Instant now) {
        Instant due = startsAt.minus(java.time.Duration.ofHours(24));
        reminderDueAt = reminderRequested && due.isAfter(now) ? due : null;
    }

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private BookingStatus status = BookingStatus.CONFIRMED;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt = Instant.now();

    @Column(name = "original_price_cents") private Integer originalPriceCents;
    @Column(name = "price_cents") private Integer priceCents;
    @Column(name = "discount_percentage", precision = 5, scale = 2) private java.math.BigDecimal discountPercentage;
    @Column(name = "campaign_id") private Long campaignId;
    @Column(name = "campaign_offer_id") private Long campaignOfferId;
    @Column(name = "campaign_title", length = 160) private String campaignTitle;
    @Column(name = "promotion_starts_on") private java.time.LocalDate promotionStartsOn;
    @Column(name = "promotion_ends_on") private java.time.LocalDate promotionEndsOn;
    public Integer getOriginalPriceCents(){return originalPriceCents;}
    public Integer getPriceCents(){return priceCents;}
    public java.math.BigDecimal getDiscountPercentage(){return discountPercentage;}
    public Long getCampaignOfferId(){return campaignOfferId;}
    public String getCampaignTitle(){return campaignTitle;}
    public java.time.LocalDate getPromotionStartsOn(){return promotionStartsOn;}
    public java.time.LocalDate getPromotionEndsOn(){return promotionEndsOn;}
    public void recordPrice(Integer original, Integer agreed, java.math.BigDecimal discount, Long campaignId,
            Long offerId, String title, java.time.LocalDate from, java.time.LocalDate to) {
        this.originalPriceCents=original;this.priceCents=agreed;this.discountPercentage=discount;
        this.campaignId=campaignId;this.campaignOfferId=offerId;this.campaignTitle=title;
        this.promotionStartsOn=from;this.promotionEndsOn=to;
    }

    public Long getId() { return id; }
    public Treatment getTreatment() { return treatment; }
    public void setTreatment(Treatment treatment) { this.treatment = treatment; }
    public Staff getStaff() { return staff; }
    public void setStaff(Staff staff) { this.staff = staff; }
    public Instant getStartsAt() { return startsAt; }
    public void setStartsAt(Instant startsAt) { this.startsAt = startsAt; }
    public Instant getEndsAt() { return endsAt; }
    public void setEndsAt(Instant endsAt) { this.endsAt = endsAt; }
    public String getCustomerName() { return customerName; }
    public void setCustomerName(String customerName) { this.customerName = customerName; }
    public String getCustomerEmail() { return customerEmail; }
    public void setCustomerEmail(String customerEmail) { this.customerEmail = customerEmail; }
    public BookingStatus getStatus() { return status; }
    public void setStatus(BookingStatus status) { this.status = status; }
    public Instant getCreatedAt() { return createdAt; }
}
