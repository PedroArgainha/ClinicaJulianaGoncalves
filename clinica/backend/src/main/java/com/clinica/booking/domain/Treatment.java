package com.clinica.booking.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.ManyToMany;
import jakarta.persistence.JoinTable;
import java.util.LinkedHashSet;
import java.util.Set;
import org.hibernate.annotations.BatchSize;

/** Um serviço com habilitações N:N. O campo staff histórico não define a pessoa que realiza a reserva. */
@Entity
@Table(name = "treatments")
public class Treatment {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String name;

    private String description;

    @Column(name = "duration_minutes", nullable = false)
    private int durationMinutes;

    @Column(name = "price_cents", nullable = false)
    private int priceCents;

    @Column(nullable = false)
    private boolean active = true;

    /** Eliminado pela clínica: some das listas, mas a linha fica para o histórico das marcações. */
    @Column(nullable = false)
    private boolean removed;
    public boolean isRemoved() { return removed; }
    public void remove() { removed = true; active = false; }

    /** Não ocupa a equipa: basta a clínica estar aberta. Aceita uma marcação de cada vez deste serviço. */
    @Column(name = "without_staff", nullable = false)
    private boolean withoutStaff;
    public boolean isWithoutStaff() { return withoutStaff; }
    public void setWithoutStaff(boolean value) { withoutStaff = value; }

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "staff_id")
    private Staff staff;

    @ManyToMany(fetch = FetchType.LAZY)
    @BatchSize(size = 16)
    @JoinTable(name = "treatment_qualified_staff",
      joinColumns = @JoinColumn(name = "treatment_id"),
      inverseJoinColumns = @JoinColumn(name = "staff_id"))
    private Set<Staff> qualifiedStaff = new LinkedHashSet<>();

    public Set<Staff> getQualifiedStaff() { return qualifiedStaff; }
    public void setQualifiedStaff(Set<Staff> staff) { this.qualifiedStaff = staff; }

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "category_id")
    private Category category;

    @Column(name = "image_url")
    private String imageUrl;

    @Column(name="navigation_category", length=50)
    private String navigationCategory;
    @Column(length=20)
    private String subcategory;
    @Column(name="requires_contact", nullable=false)
    private boolean requiresContact;
    @Column(name="catalog_key", length=200)
    private String catalogKey;
    public String getNavigationCategory(){return navigationCategory;}
    public void setNavigationCategory(String value){navigationCategory=value;}
    public String getSubcategory(){return subcategory;}
    public void setSubcategory(String value){subcategory=value;}
    public boolean isRequiresContact(){return requiresContact;}
    public void setRequiresContact(boolean value){requiresContact=value;}
    public String getCatalogKey(){return catalogKey;}
    public void setCatalogKey(String value){catalogKey=value;}
    public boolean isOnlineBookable(){return active&&!requiresContact&&durationMinutes>=15&&durationMinutes<=480&&(withoutStaff||qualifiedStaff.stream().anyMatch(Staff::isActive));}

    public Long getId() { return id; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
    public int getDurationMinutes() { return durationMinutes; }
    public void setDurationMinutes(int durationMinutes) { this.durationMinutes = durationMinutes; }
    public int getPriceCents() { return priceCents; }
    public void setPriceCents(int priceCents) { this.priceCents = priceCents; }
    public boolean isActive() { return active; }
    public void setActive(boolean active) { this.active = active; }
    public Staff getStaff() { return staff; }
    public void setStaff(Staff staff) { this.staff = staff; }
    public Category getCategory() { return category; }
    public void setCategory(Category category) { this.category = category; }
    public String getImageUrl() { return imageUrl; }
    public void setImageUrl(String imageUrl) { this.imageUrl = imageUrl; }
}
