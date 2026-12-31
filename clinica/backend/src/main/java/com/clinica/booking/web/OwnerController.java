package com.clinica.booking.web;

import com.clinica.booking.config.AppProperties;
import com.clinica.booking.domain.Category;
import com.clinica.booking.domain.Role;
import com.clinica.booking.domain.Staff;
import com.clinica.booking.domain.Treatment;
import com.clinica.booking.repo.CategoryRepository;
import com.clinica.booking.repo.StaffRepository;
import com.clinica.booking.repo.TreatmentRepository;
import com.clinica.booking.service.StaffService;
import com.clinica.booking.web.PublicController.TreatmentView;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Gestão da equipa e dos serviços; só a dona (role OWNER) tem acesso. */
@RestController
@RequestMapping("/api/owner")
public class OwnerController {

    public record StaffView(Long id, String name, String email, String role, boolean active, boolean invitationPending,
            boolean canProvideServices) {}

    public record NewStaff(
            @NotBlank(message = "Indique o nome.") @Size(max = 120) String name,
            @NotBlank(message = "Indique o email.") @Email(message = "Indique um email válido.") @Size(max = 255) String email) {}

    public record StaffUpdate(
            @Size(min = 1, max = 120) String name,
            @Email @Size(max = 255) String email,
            @Size(min = 8, max = 72) String password,
            Boolean active) {}

    public record NewTreatment(
            @NotBlank(message = "Indique o nome do serviço.") @Size(max = 120) String name,
            @Size(max = 1000) String description,
            @Min(value = 15, message = "A duração mínima é 15 minutos.") @Max(value = 480, message = "A duração máxima é 8 horas.") int durationMinutes,
            @Min(value = 0, message = "O preço não pode ser negativo.") int priceCents,
            @NotNull(message = "Escolha as colaboradoras.") List<Long> staffIds,
            Long categoryId,
            @Size(max = 500, message = "O endereço da foto é demasiado longo.") String imageUrl,
            @jakarta.validation.constraints.Pattern(regexp="medicina-tradicional-chinesa|estetica-avancada|depilacao-laser|bronzeamento-natural|terapias-integrativas|spa") String navigationCategory,
            @jakarta.validation.constraints.Pattern(regexp="corpo|rosto") String subcategory,
            Boolean requiresContact, Boolean withoutStaff) {}

    public record TreatmentPatch(@NotNull Boolean active) {}

    private final StaffRepository staff;
    private final TreatmentRepository treatments;
    private final CategoryRepository categories;
    private final StaffService staffService;
    private final String administrativeEmail;

    public OwnerController(
            StaffRepository staff,
            TreatmentRepository treatments,
            CategoryRepository categories,
            StaffService staffService,
            AppProperties properties,
            @Value("${app.owner-administrative-only:false}") boolean ownerAdministrativeOnly) {
        this.staff = staff;
        this.treatments = treatments;
        this.categories = categories;
        this.staffService = staffService;
        this.administrativeEmail = ownerAdministrativeOnly ? properties.ownerEmail().trim() : "";
    }

    @GetMapping("/staff")
    public List<StaffView> listStaff() {
        return staff.findAllByOrderByNameAsc().stream().map(this::staffView).toList();
    }

    @PostMapping("/staff")
    @ResponseStatus(HttpStatus.CREATED)
    public StaffView createStaff(@Valid @RequestBody NewStaff req) {
        return staffView(staffService.invite(req.name(), req.email()));
    }

    @PatchMapping("/staff/{id}")
    public StaffView updateStaff(@PathVariable Long id, @Valid @RequestBody StaffUpdate req) {
        return staffView(staffService.updateCollaborator(id, req.name(), req.email(), req.password(), req.active()));
    }

    @PostMapping("/staff/{id}/invitation")
    public void resendInvitation(@PathVariable Long id){staffService.resendInvitation(id);}

    @PostMapping("/staff/{id}/revoke")
    public void revokeSessions(@PathVariable Long id){
        var account=staff.findById(id).orElseThrow(()->new ApiException(HttpStatus.NOT_FOUND,"Conta não encontrada."));
        if(account.getRole()!=Role.STAFF)throw new ApiException(HttpStatus.FORBIDDEN,"A conta da proprietária está protegida.");
        staffService.revokeAccessSessions(id);
    }

    @GetMapping("/treatments")
    @Transactional(readOnly = true)
    public List<TreatmentView> listTreatments() {
        return treatments.findByRemovedFalseOrderByIdAsc().stream().map(TreatmentView::forOwner).toList();
    }

    @PostMapping("/treatments")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public TreatmentView createTreatment(@Valid @RequestBody NewTreatment req) {
        staff.lockAllForBooking();
        requireProviders(req);
        List<Staff> therapists = staff.findAllById(req.staffIds());
        if (therapists.size() != new java.util.HashSet<>(req.staffIds()).size()
                || therapists.stream().anyMatch(member -> !isSelectableProvider(member)))
            throw new ApiException(HttpStatus.BAD_REQUEST,"Colaboradoras inválidas.");
        Category category = categoryFor(req);
        Treatment t = new Treatment();
        t.setName(req.name().trim());
        t.setDescription(req.description() == null ? null : req.description().trim());
        t.setDurationMinutes(req.durationMinutes());
        t.setPriceCents(req.priceCents());
        t.setWithoutStaff(Boolean.TRUE.equals(req.withoutStaff()));
        t.setStaff(therapists.isEmpty() ? null : therapists.get(0)); // campo legado de treatments; não é atribuição de reserva
        t.getQualifiedStaff().addAll(therapists);
        t.setCategory(category);
        t.setImageUrl(cleanImageUrl(req.imageUrl()));
        t.setNavigationCategory(req.navigationCategory());
        t.setSubcategory(req.subcategory());
        t.setRequiresContact(Boolean.TRUE.equals(req.requiresContact()));
        return TreatmentView.forOwner(treatments.save(t));
    }

    @PutMapping("/treatments/{id}")
    @Transactional
    public TreatmentView updateTreatment(@PathVariable Long id, @Valid @RequestBody NewTreatment req) {
        staff.lockAllForBooking();
        Treatment t = treatments.findWithStaffById(id).filter(found -> !found.isRemoved())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Serviço não encontrado."));
        requireProviders(req);
        List<Staff> therapists = staff.findAllById(req.staffIds());
        if (therapists.size() != new java.util.HashSet<>(req.staffIds()).size()
                || therapists.stream().anyMatch(member -> !isSelectableProvider(member) && !t.getQualifiedStaff().contains(member))) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Colaboradoras inválidas.");
        }
        boolean removingAdministrativeAccount = t.getQualifiedStaff().stream()
                .anyMatch(member -> !canProvideServices(member) && !therapists.contains(member));
        if (removingAdministrativeAccount && !Boolean.TRUE.equals(req.withoutStaff()) && therapists.stream().noneMatch(this::isSelectableProvider)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Selecione uma prestadora ativa antes de retirar a associação administrativa.");
        }
        Category category = categoryFor(req);
        t.setName(req.name().trim());
        t.setDescription(req.description() == null ? null : req.description().trim());
        t.setDurationMinutes(req.durationMinutes());
        t.setPriceCents(req.priceCents());
        t.setCategory(category);
        t.setImageUrl(cleanImageUrl(req.imageUrl()));
        t.setNavigationCategory(req.navigationCategory());
        t.setSubcategory(req.subcategory());
        t.setRequiresContact(Boolean.TRUE.equals(req.requiresContact()));
        t.setWithoutStaff(Boolean.TRUE.equals(req.withoutStaff()));
        if (!therapists.isEmpty()) t.setStaff(therapists.get(0)); // legado: não atribui colaboradora à reserva
        t.getQualifiedStaff().clear();
        t.getQualifiedStaff().addAll(therapists);
        return TreatmentView.forOwner(t);
    }

    @PatchMapping("/treatments/{id}")
    @Transactional
    public TreatmentView patchTreatment(@PathVariable Long id, @Valid @RequestBody TreatmentPatch patch) {
        staff.lockAllForBooking();
        Treatment t = treatments.findWithStaffById(id).filter(found -> !found.isRemoved())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Serviço não encontrado."));
        t.setActive(patch.active());
        return TreatmentView.forOwner(t);
    }

    @DeleteMapping("/treatments/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    public void removeTreatment(@PathVariable Long id) {
        staff.lockAllForBooking();
        treatments.findById(id).filter(found -> !found.isRemoved())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Serviço não encontrado.")).remove();
    }

    private static void requireProviders(NewTreatment req) {
        if (req.staffIds().isEmpty() && !Boolean.TRUE.equals(req.withoutStaff()))
            throw new ApiException(HttpStatus.BAD_REQUEST, "Escolha as colaboradoras.");
    }

    private Category categoryFor(NewTreatment req){
        if(req.categoryId()!=null)return categories.findById(req.categoryId()).orElseThrow(()->new ApiException(HttpStatus.BAD_REQUEST,"Categoria não encontrada."));
        if(req.navigationCategory()==null)throw new ApiException(HttpStatus.BAD_REQUEST,"Escolha uma categoria ou uma área no site.");
        return null;
    }

    private StaffView staffView(Staff member) {
        return new StaffView(member.getId(), member.getName(), member.getEmail(), member.getRole().name(),
                member.isActive(), member.isInvitationPending(), canProvideServices(member));
    }

    private boolean canProvideServices(Staff member) {
        return administrativeEmail.isEmpty() || member.getRole() != Role.OWNER
                || !administrativeEmail.equalsIgnoreCase(member.getEmail());
    }

    private boolean isSelectableProvider(Staff member) {
        return member.isActive() && !member.isInvitationPending() && canProvideServices(member);
    }

    private static String cleanImageUrl(String raw) {
        return com.clinica.booking.service.ImageReferences.clean(raw);
    }
}
