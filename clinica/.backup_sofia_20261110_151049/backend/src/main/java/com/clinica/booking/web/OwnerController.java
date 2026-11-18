package com.clinica.booking.web;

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
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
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

    public record StaffView(Long id, String name, String email, String role, boolean active) {
        static StaffView of(Staff s) {
            return new StaffView(s.getId(), s.getName(), s.getEmail(), s.getRole().name(), s.isActive());
        }
    }

    public record NewStaff(
            @NotBlank(message = "Indique o nome.") @Size(max = 120) String name,
            @NotBlank(message = "Indique o email.") @Email(message = "Indique um email válido.") String email,
            @NotBlank(message = "Indique a palavra-passe.") @Size(min = 8, message = "A palavra-passe precisa de pelo menos 8 caracteres.") String password) {}

    public record NewTreatment(
            @NotBlank(message = "Indique o nome do serviço.") @Size(max = 120) String name,
            @Size(max = 1000) String description,
            @Min(value = 15, message = "A duração mínima é 15 minutos.") @Max(value = 480, message = "A duração máxima é 8 horas.") int durationMinutes,
            @Min(value = 0, message = "O preço não pode ser negativo.") int priceCents,
            @NotNull(message = "Escolha as colaboradoras.") @Size(min=1) List<Long> staffIds,
            @NotNull(message = "Escolha a categoria.") Long categoryId,
            @Size(max = 500, message = "O endereço da foto é demasiado longo.") String imageUrl) {}

    public record TreatmentPatch(@NotNull Boolean active) {}

    private final StaffRepository staff;
    private final TreatmentRepository treatments;
    private final CategoryRepository categories;
    private final StaffService staffService;

    public OwnerController(
            StaffRepository staff,
            TreatmentRepository treatments,
            CategoryRepository categories,
            StaffService staffService) {
        this.staff = staff;
        this.treatments = treatments;
        this.categories = categories;
        this.staffService = staffService;
    }

    @GetMapping("/staff")
    public List<StaffView> listStaff() {
        return staff.findAllByOrderByNameAsc().stream().map(StaffView::of).toList();
    }

    @PostMapping("/staff")
    @ResponseStatus(HttpStatus.CREATED)
    public StaffView createStaff(@Valid @RequestBody NewStaff req) {
        return StaffView.of(staffService.create(req.name(), req.email(), req.password(), Role.STAFF));
    }

    @GetMapping("/treatments")
    @Transactional(readOnly = true)
    public List<TreatmentView> listTreatments() {
        return treatments.findAllByOrderByIdAsc().stream().map(TreatmentView::of).toList();
    }

    @PostMapping("/treatments")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public TreatmentView createTreatment(@Valid @RequestBody NewTreatment req) {
        List<Staff> therapists = staff.findAllById(req.staffIds());
        if(therapists.size()!=new java.util.HashSet<>(req.staffIds()).size() || therapists.stream().anyMatch(x -> !x.isActive()))
            throw new ApiException(HttpStatus.BAD_REQUEST,"Colaboradoras inválidas.");
        Category category = categories.findById(req.categoryId())
                .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "Categoria não encontrada."));
        Treatment t = new Treatment();
        t.setName(req.name().trim());
        t.setDescription(req.description() == null ? null : req.description().trim());
        t.setDurationMinutes(req.durationMinutes());
        t.setPriceCents(req.priceCents());
        t.setStaff(therapists.get(0)); // campo legado de treatments; não é atribuição de reserva
        t.getQualifiedStaff().addAll(therapists);
        t.setCategory(category);
        t.setImageUrl(cleanImageUrl(req.imageUrl()));
        return TreatmentView.of(treatments.save(t));
    }

    @PutMapping("/treatments/{id}")
    @Transactional
    public TreatmentView updateTreatment(@PathVariable Long id, @Valid @RequestBody NewTreatment req) {
        Treatment t = treatments.findWithStaffById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Serviço não encontrado."));
        List<Staff> therapists = staff.findAllById(req.staffIds());
        if (therapists.size() != new java.util.HashSet<>(req.staffIds()).size() || therapists.stream().anyMatch(x -> !x.isActive()))
            throw new ApiException(HttpStatus.BAD_REQUEST, "Colaboradoras inválidas.");
        Category category = categories.findById(req.categoryId())
                .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "Categoria não encontrada."));
        t.setName(req.name().trim());
        t.setDescription(req.description() == null ? null : req.description().trim());
        t.setDurationMinutes(req.durationMinutes());
        t.setPriceCents(req.priceCents());
        t.setCategory(category);
        t.setImageUrl(cleanImageUrl(req.imageUrl()));
        t.setStaff(therapists.get(0)); // legado: não atribui colaboradora à reserva
        t.getQualifiedStaff().clear();
        t.getQualifiedStaff().addAll(therapists);
        return TreatmentView.of(t);
    }

    @PatchMapping("/treatments/{id}")
    @Transactional
    public TreatmentView patchTreatment(@PathVariable Long id, @Valid @RequestBody TreatmentPatch patch) {
        Treatment t = treatments.findWithStaffById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Serviço não encontrado."));
        t.setActive(patch.active());
        return TreatmentView.of(t);
    }

    /** Aceita só ficheiros do próprio site (/images/...) ou endereços https. */
    private static String cleanImageUrl(String raw) {
        if (raw == null || raw.isBlank()) {
            return null;
        }
        String value = raw.trim();
        if (!(value.startsWith("/images/") || value.startsWith("https://"))) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "O endereço da foto tem de começar por /images/ ou https://");
        }
        return value;
    }
}
