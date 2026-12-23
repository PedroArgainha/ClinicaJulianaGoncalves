package com.clinica.booking;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.clinica.booking.domain.BookingStatus;
import com.clinica.booking.domain.Role;
import com.clinica.booking.repo.BookingRepository;
import com.clinica.booking.repo.StaffRepository;
import com.clinica.booking.repo.TreatmentRepository;
import com.clinica.booking.service.ClinicScheduleService;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import jakarta.persistence.EntityManager;
import java.time.*;
import java.util.*;
import java.util.concurrent.*;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

@org.springframework.context.annotation.Import(AuthTestSupport.Config.class)
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class StaffManagementIntegrationTest {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired StaffRepository staff;
    @Autowired TreatmentRepository treatments;
    @Autowired BookingRepository bookings;
    @Autowired ClinicScheduleService schedule;
    @Autowired EntityManager em;

    private JsonNode body(ResultActions result) throws Exception {
        return json.readTree(result.andReturn().getResponse().getContentAsString());
    }
    private String login(String email, String password) throws Exception {
        return AuthTestSupport.login(mvc,json,email,password);
    }
    private String ownerToken() throws Exception { return login("dona@teste.local","palavra-passe-teste"); }
    private long ownerId() { return staff.findByEmailIgnoreCase("dona@teste.local").orElseThrow().getId(); }
    private JsonNode createStaff(String token, String suffix) throws Exception {
        var created=body(mvc.perform(post("/api/owner/staff").cookie(new jakarta.servlet.http.Cookie("CLINICA_SESSION",token))
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(Map.of(
                        "name","Teste "+suffix,"email",suffix+"@example.test","password","password12345","role","OWNER"))))
                .andExpect(status().isCreated()));
        AuthTestSupport.accept(mvc,json,suffix+"@example.test","password12345");return created;
    }
    private ResultActions patchStaff(String token, long id, Map<String,?> values) throws Exception {
        return mvc.perform(patch("/api/owner/staff/{id}",id).cookie(new jakarta.servlet.http.Cookie("CLINICA_SESSION",token))
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(values)));
    }
    private Map<String,Object> serviceBody(String name, List<Long> ids) throws Exception {
        long category = body(mvc.perform(get("/api/categories")).andExpect(status().isOk())).get(0).get("id").asLong();
        return Map.of("name",name,"description","","durationMinutes",60,"priceCents",4500,"staffIds",ids,"categoryId",category,"imageUrl","");
    }
    private long createService(String token, String name, List<Long> ids) throws Exception {
        return body(mvc.perform(post("/api/owner/treatments").cookie(new jakarta.servlet.http.Cookie("CLINICA_SESSION",token))
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(serviceBody(name,ids))))
                .andExpect(status().isCreated())).get("id").asLong();
    }
    private LocalDate availableDay() {
        LocalDate day=LocalDate.now(ZoneId.of("Europe/Lisbon")).plusDays(21);
        while(day.getDayOfWeek().getValue()>5 || schedule.effectiveWindows(day).stream()
                .noneMatch(w->!LocalTime.parse(w.start()).isAfter(LocalTime.of(10,0)) && !LocalTime.parse(w.end()).isBefore(LocalTime.of(13,0)))) day=day.plusDays(1);
        return day;
    }
    private String request(long id, Instant starts) throws Exception {
        return json.writeValueAsString(Map.of("treatmentId",id,"startsAt",starts.toString(),"customerName","Teste capacidade","customerPhone","912345678"));
    }
    private boolean hasSlot(long id, LocalDate day, Instant starts) throws Exception {
        JsonNode slots=body(mvc.perform(get("/api/services/{id}/slots",id).param("date",day.toString())).andExpect(status().isOk()));
        for(JsonNode slot:slots) if(Instant.parse(slot.get("startsAt").asText()).equals(starts))return true;
        return false;
    }

    @Test
    void newStaffCanAcceptBookingsDuringClinicSaturdayHours() throws Exception {
        String owner=ownerToken();
        long member=createStaff(owner,"saturday-default").get("id").asLong();
        long service=createService(owner,"Serviço de sábado",List.of(member));
        ZoneId zone=ZoneId.of("Europe/Lisbon");
        LocalDate saturday=LocalDate.now(zone).plusDays(14)
                .with(java.time.temporal.TemporalAdjusters.nextOrSame(DayOfWeek.SATURDAY));
        while(schedule.effectiveWindows(saturday).isEmpty()) saturday=saturday.plusWeeks(1);
        assertTrue(hasSlot(service,saturday,saturday.atTime(9,0).atZone(zone).toInstant()));
        assertTrue(hasSlot(service,saturday,saturday.atTime(17,0).atZone(zone).toInstant()));
        assertFalse(hasSlot(service,saturday,saturday.atTime(18,0).atZone(zone).toInstant()));
        assertFalse(hasSlot(service,saturday.plusDays(1),saturday.plusDays(1).atTime(10,0).atZone(zone).toInstant()));
    }

    @Test
    void ownerOnlyCreatesStaffAndCannotManageOwnerAccounts() throws Exception {
        String owner=ownerToken(), worker=login("ines@clinica.local","demo12345");
        mvc.perform(get("/api/owner/staff")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/owner/staff").cookie(new jakarta.servlet.http.Cookie("CLINICA_SESSION",worker))).andExpect(status().isForbidden());
        mvc.perform(post("/api/owner/staff").cookie(new jakarta.servlet.http.Cookie("CLINICA_SESSION",worker))
                .contentType(MediaType.APPLICATION_JSON).content("{\"name\":\"Teste\",\"email\":\"x@example.test\",\"password\":\"password12345\"}"))
                .andExpect(status().isForbidden());
        JsonNode created=createStaff(owner,"owner-injection");
        long id=created.get("id").asLong();
        assertEquals("STAFF",created.get("role").asText());
        patchStaff(worker,id,Map.of("active",false)).andExpect(status().isForbidden());
        patchStaff(owner,ownerId(),Map.of("active",false)).andExpect(status().isForbidden());
        patchStaff(owner,id,Map.of("name","Nome atualizado","role","OWNER")).andExpect(status().isOk());
        em.flush();em.clear();
        assertEquals(Role.STAFF,staff.findById(id).orElseThrow().getRole());
        assertEquals("Nome atualizado",staff.findById(id).orElseThrow().getName());
    }

    @Test
    void removingAccessAndChangingPasswordRevokeExistingSessions() throws Exception {
        String owner=ownerToken();
        long id=createStaff(owner,"revoke").get("id").asLong();
        String original=login("revoke@example.test","password12345");
        mvc.perform(get("/api/staff/me").cookie(new jakarta.servlet.http.Cookie("CLINICA_SESSION",original))).andExpect(status().isOk());
        patchStaff(owner,id,Map.of("active",false)).andExpect(status().isOk());
        mvc.perform(get("/api/staff/me").cookie(new jakarta.servlet.http.Cookie("CLINICA_SESSION",original))).andExpect(status().isUnauthorized());
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"revoke@example.test\",\"password\":\"password12345\"}")).andExpect(status().isUnauthorized());
        patchStaff(owner,id,Map.of("active",true)).andExpect(status().isOk());
        mvc.perform(get("/api/staff/me").cookie(new jakarta.servlet.http.Cookie("CLINICA_SESSION",original))).andExpect(status().isUnauthorized());
        String reactivated=login("revoke@example.test","password12345");
        patchStaff(owner,id,Map.of("password","newpassword123")).andExpect(status().isBadRequest());
        mvc.perform(post("/api/auth/recover").contentType(MediaType.APPLICATION_JSON).content("{\"email\":\"revoke@example.test\"}")).andExpect(status().isOk());
        String resetToken=AuthTestSupport.links.get("revoke@example.test").split("token=")[1];
        mvc.perform(post("/api/auth/set-password").contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(Map.of("token",resetToken,"password","newpassword123","invitation",false)))).andExpect(status().isOk());
        mvc.perform(get("/api/staff/me").cookie(new jakarta.servlet.http.Cookie("CLINICA_SESSION",reactivated))).andExpect(status().isUnauthorized());
        String updated=login("revoke@example.test","newpassword123");
        mvc.perform(get("/api/staff/me").cookie(new jakarta.servlet.http.Cookie("CLINICA_SESSION",updated))).andExpect(status().isOk());
        assertTrue(staff.existsById(id));
    }

    @Test
    void associationsPersistAndInactiveMembersDoNotProvideCapacity() throws Exception {
        String owner=ownerToken();
        long worker=createStaff(owner,"qualification").get("id").asLong();
        List<Long> members=List.of(ownerId(),worker);
        long shared=createService(owner,"Partilhado",members);
        long exclusive=createService(owner,"Só colaboradora",List.of(worker));
        em.flush();em.clear();
        assertEquals(new HashSet<>(members),treatments.findWithStaffById(shared).orElseThrow().getQualifiedStaff().stream()
                .map(s->s.getId()).collect(java.util.stream.Collectors.toSet()));
        LocalDate day=availableDay();
        Instant starts=day.atTime(10,0).atZone(ZoneId.of("Europe/Lisbon")).toInstant();
        long first=body(mvc.perform(post("/api/bookings").contentType(MediaType.APPLICATION_JSON).content(request(shared,starts)))
                .andExpect(status().isCreated())).get("id").asLong();
        mvc.perform(post("/api/bookings").contentType(MediaType.APPLICATION_JSON).content(request(shared,starts.plusSeconds(900))))
                .andExpect(status().isCreated());
        mvc.perform(post("/api/bookings").contentType(MediaType.APPLICATION_JSON).content(request(shared,starts.plusSeconds(1800))))
                .andExpect(status().isConflict());
        assertNull(bookings.findById(first).orElseThrow().getStaff());
        patchStaff(owner,worker,Map.of("active",false)).andExpect(status().isOk());
        assertEquals(BookingStatus.CONFIRMED,bookings.findById(first).orElseThrow().getStatus());
        assertFalse(hasSlot(shared,day,starts.plusSeconds(1800)));
        assertTrue(hasSlot(shared,day,starts.plusSeconds(7200)),"A sobrelotação antiga não bloqueia horas sem sobreposição.");
        mvc.perform(get("/api/services/{id}/slots",exclusive).param("date",day.toString())).andExpect(status().isNotFound());
        JsonNode updated=body(mvc.perform(put("/api/owner/treatments/{id}",shared).cookie(new jakarta.servlet.http.Cookie("CLINICA_SESSION",owner))
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(serviceBody("Nome alterado",members))))
                .andExpect(status().isOk()));
        assertEquals(2,updated.get("staffIds").size(),"O formulário recebe também associações inativas existentes.");
        mvc.perform(put("/api/owner/treatments/{id}",shared).cookie(new jakarta.servlet.http.Cookie("CLINICA_SESSION",owner))
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(serviceBody("Sem habilitadas",List.of()))))
                .andExpect(status().isBadRequest());
        List<Long> reduced=List.of(ownerId());
        mvc.perform(put("/api/owner/treatments/{id}",shared).cookie(new jakarta.servlet.http.Cookie("CLINICA_SESSION",owner))
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(serviceBody("Só Juliana",reduced))))
                .andExpect(status().isOk());
        em.flush();em.clear();
        assertEquals(1,treatments.findWithStaffById(shared).orElseThrow().getQualifiedStaff().size());
    }

    @Test
    @Transactional(propagation=Propagation.NOT_SUPPORTED)
    void simultaneousRequestsCannotBookTheLastCapacityTwice() throws Exception {
        String owner=ownerToken();
        long service=createService(owner,"Concorrência habilitações",List.of(ownerId()));
        LocalDate day=availableDay().plusDays(7);
        while(day.getDayOfWeek().getValue()>5 || schedule.effectiveWindows(day).isEmpty())day=day.plusDays(1);
        Instant starts=day.atTime(10,0).atZone(ZoneId.of("Europe/Lisbon")).toInstant();
        String payload=request(service,starts);
        ExecutorService executor=Executors.newFixedThreadPool(2);
        CountDownLatch ready=new CountDownLatch(2),go=new CountDownLatch(1);
        try {
            Callable<Integer> submit=()->{ready.countDown();assertTrue(go.await(10,TimeUnit.SECONDS));
                return mvc.perform(post("/api/bookings").contentType(MediaType.APPLICATION_JSON).content(payload)).andReturn().getResponse().getStatus();};
            Future<Integer> a=executor.submit(submit),b=executor.submit(submit);
            assertTrue(ready.await(10,TimeUnit.SECONDS));go.countDown();
            var statuses=new ArrayList<>(List.of(a.get(20,TimeUnit.SECONDS),b.get(20,TimeUnit.SECONDS)));
            Collections.sort(statuses);
            assertEquals(List.of(201,409),statuses);
        } finally {
            go.countDown();executor.shutdownNow();
            bookings.deleteAll(bookings.findAll().stream().filter(b->b.getTreatment().getId().equals(service)).toList());
            treatments.deleteById(service);
        }
    }
}
