package com.clinica.booking.service;

import com.clinica.booking.domain.Availability;
import com.clinica.booking.domain.Role;
import com.clinica.booking.domain.Staff;
import com.clinica.booking.repo.AvailabilityRepository;
import com.clinica.booking.repo.StaffRepository;
import com.clinica.booking.web.ApiException;
import java.time.DayOfWeek;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class StaffService {

    private final StaffRepository staff;
    private final AvailabilityRepository availability;
    private final PasswordEncoder encoder;
    private final com.clinica.booking.security.EmailAuthService auth;

    public StaffService(StaffRepository staff, AvailabilityRepository availability, PasswordEncoder encoder, com.clinica.booking.security.EmailAuthService auth) {
        this.staff = staff;
        this.availability = availability;
        this.encoder = encoder;
        this.auth = auth;
    }

    /** Cria a colaboradora com o horário semanal habitual da clínica, editável por ela. */
    @Transactional
    public Staff create(String name, String email, String password, Role role) {
        if (staff.existsByEmailIgnoreCase(email.trim())) {
            throw new ApiException(HttpStatus.CONFLICT, "Já existe uma colaboradora com este email.");
        }
        Staff s = new Staff();
        s.setName(name.trim());
        s.setEmail(email.trim().toLowerCase(java.util.Locale.ROOT));
        validatePasswordLength(password);
        s.setPasswordHash(encoder.encode(password));
        s.setRole(role);
        s = staff.save(s);

        List<Availability> defaults = new ArrayList<>();
        for (DayOfWeek day : DayOfWeek.values()) {
            for (var window : ClinicScheduleService.regularWindows(day)) {
                defaults.add(new Availability(s, day.getValue(),
                        LocalTime.parse(window.start()), LocalTime.parse(window.end())));
            }
        }
        availability.saveAll(defaults);
        return s;
    }

    /** Só contas STAFF podem ser geridas nesta área; a proprietária fica protegida. */
    @Transactional
    public Staff updateCollaborator(Long id, String name, String email, String password, Boolean active) {
        staff.lockAllForBooking();
        Staff member = staff.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Colaboradora não encontrada."));
        if (member.getRole() != Role.STAFF) {
            throw new ApiException(HttpStatus.FORBIDDEN, "A conta da proprietária não pode ser alterada nesta área.");
        }
        if(password!=null)throw new ApiException(HttpStatus.BAD_REQUEST,"A palavra-passe deve ser definida pela própria colaboradora através da recuperação de acesso.");
        if(Boolean.TRUE.equals(active)&&member.isInvitationPending())throw new ApiException(HttpStatus.BAD_REQUEST,"A colaboradora precisa de aceitar o convite primeiro.");
        boolean emailChanged=email!=null&&!email.trim().equalsIgnoreCase(member.getEmail());
        boolean revoke = active != null && !active;
        if (name != null) {
            if (name.isBlank()) throw new ApiException(HttpStatus.BAD_REQUEST, "Indique o nome.");
            member.setName(name.trim());
        }
        if (email != null) {
            if (email.isBlank()) throw new ApiException(HttpStatus.BAD_REQUEST, "Indique um email válido.");
            var existing = staff.findByEmailIgnoreCase(email.trim().toLowerCase(java.util.Locale.ROOT));
            if (existing.isPresent() && !existing.get().getId().equals(id)) {
                throw new ApiException(HttpStatus.CONFLICT, "Já existe uma conta com este email.");
            }
            revoke |= !email.trim().equalsIgnoreCase(member.getEmail());
            member.setEmail(email.trim().toLowerCase(java.util.Locale.ROOT));
        }
        if (active != null) {member.setActive(active);if(!active)member.setInvitationPending(false); }
        if (revoke) member.revokeTokens();
        if(emailChanged){member.setInvitationPending(true);member.setActive(false);auth.sendInvitation(member);}
        auth.auditChange(id,"ACCOUNT_UPDATED");
        return member;
    }

    @Transactional
    public Staff invite(String name,String email){
        Staff member=create(name,email,java.util.UUID.randomUUID().toString(),Role.STAFF);
        member.setActive(false);member.setInvitationPending(true);
        auth.sendInvitation(member);return member;
    }
    public void revokeAccessSessions(Long id){auth.revoke(id);}

    @Transactional
    public void resendInvitation(Long id){
        var member=staff.findByIdForUpdate(id).orElseThrow(()->new ApiException(HttpStatus.NOT_FOUND,"Conta não encontrada."));
        if(member.getRole()!=Role.STAFF||!member.isInvitationPending())throw new ApiException(HttpStatus.BAD_REQUEST,"Esta conta não tem um convite pendente.");
        auth.sendInvitation(member);
    }

    private static void validatePasswordLength(String password) {
        if (password.getBytes(java.nio.charset.StandardCharsets.UTF_8).length > 72) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "A palavra-passe é demasiado longa.");
        }
    }

    @Transactional
    public void replaceAvailability(Long staffId, List<Availability> windows) {
        availability.deleteAllForStaff(staffId);
        availability.saveAll(windows);
    }
}
