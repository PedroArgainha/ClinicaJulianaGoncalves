package com.clinica.booking;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import com.clinica.booking.repo.*;
import com.clinica.booking.service.CampaignService;
import com.clinica.booking.service.SlotService;
import tools.jackson.databind.*;
import jakarta.persistence.EntityManager;
import jakarta.servlet.http.Cookie;
import java.time.*;
import java.util.*;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;
@SpringBootTest(properties = "app.owner-administrative-only=true")
@AutoConfigureMockMvc @ActiveProfiles("test") @Import(AuthTestSupport.Config.class) @Transactional
class PublicCatalogIntegrationTest {
 @Autowired MockMvc mvc;@Autowired ObjectMapper json;@Autowired TreatmentRepository treatments;@Autowired EntityManager em;@Autowired SlotService slots;
 @Autowired StaffRepository staff;
 private JsonNode body(org.springframework.test.web.servlet.ResultActions action)throws Exception{return json.readTree(action.andReturn().getResponse().getContentAsString());}
 @Test void contactOnlyServiceIsVisibleButCannotBypassOnlineBooking()throws Exception{
  var treatment=treatments.findByActiveTrueAndStaffActiveTrueOrderByIdAsc().get(0);
  treatment.setRequiresContact(true);treatment.setNavigationCategory("estetica-avancada");treatment.setSubcategory("rosto");treatments.saveAndFlush(treatment);em.clear();
  long id=treatment.getId();var list=body(mvc.perform(get("/api/services")).andExpect(status().isOk()));JsonNode contact=null;for(var service:list)if(service.get("id").asLong()==id)contact=service;
  assertNotNull(contact);assertTrue(contact.get("requiresContact").asBoolean());
  for(var service:list){assertFalse(service.has("staffIds"),"O catálogo público não expõe identificadores da equipa.");assertTrue(service.has("bookable"));}
  assertFalse(contact.get("bookable").asBoolean(),"Um serviço com contacto prévio não aceita marcação online.");
  assertTrue(java.util.stream.StreamSupport.stream(list.spliterator(),false).anyMatch(service->service.get("bookable").asBoolean()));assertEquals("rosto",contact.get("subcategory").asText());assertEquals("estetica-avancada",contact.get("navigationCategory").asText());
  LocalDate date=LocalDate.now().plusDays(15);
  for(String endpoint:List.of("slots","availability","days"))mvc.perform(get("/api/services/{id}/"+endpoint,id).param("date",date.toString()).param("from",date.toString())).andExpect(status().isNotFound());
  mvc.perform(get("/api/services/{id}/quote",id)).andExpect(status().isNotFound());
  mvc.perform(post("/api/bookings").contentType("application/json").content(json.writeValueAsString(Map.of("treatmentId",id,"startsAt",date.atTime(10,0).toInstant(ZoneOffset.UTC).toString(),"customerName","Teste","customerPhone","912345678")))).andExpect(status().isNotFound());
  var persisted=treatments.findWithStaffById(id).orElseThrow();assertFalse(CampaignService.available(persisted));assertTrue(slots.freeSlots(persisted,date).isEmpty());
 }
 @Test void publicAreaAndSubcategoryPersistThroughExistingOwnerEditor()throws Exception{
  String owner=AuthTestSupport.login(mvc,json,"dona@teste.local","palavra-passe-teste");var original=treatments.findByActiveTrueAndStaffActiveTrueOrderByIdAsc().get(0);
  Map<String,Object> payload=new HashMap<>();payload.put("name",original.getName());payload.put("description","");payload.put("durationMinutes",original.getDurationMinutes());payload.put("priceCents",original.getPriceCents());payload.put("staffIds",original.getQualifiedStaff().stream().map(s->s.getId()).toList());payload.put("categoryId",original.getCategory().getId());payload.put("imageUrl","");payload.put("navigationCategory","estetica-avancada");payload.put("subcategory","corpo");payload.put("requiresContact",true);
  long id=original.getId();mvc.perform(put("/api/owner/treatments/{id}",id).cookie(new Cookie("CLINICA_SESSION",owner)).contentType("application/json").content(json.writeValueAsString(payload))).andExpect(status().isOk());em.flush();em.clear();var saved=treatments.findWithStaffById(id).orElseThrow();assertEquals("corpo",saved.getSubcategory());assertEquals("estetica-avancada",saved.getNavigationCategory());assertTrue(saved.isRequiresContact());
  payload.remove("categoryId");payload.put("requiresContact",false);
  mvc.perform(put("/api/owner/treatments/{id}",id).cookie(new Cookie("CLINICA_SESSION",owner)).contentType("application/json").content(json.writeValueAsString(payload))).andExpect(status().isOk());em.flush();em.clear();assertNull(treatments.findWithStaffById(id).orElseThrow().getCategory());assertEquals("estetica-avancada",treatments.findWithStaffById(id).orElseThrow().getNavigationCategory());
  payload.put("navigationCategory","inexistent-area");mvc.perform(put("/api/owner/treatments/{id}",id).cookie(new Cookie("CLINICA_SESSION",owner)).contentType("application/json").content(json.writeValueAsString(payload))).andExpect(status().isBadRequest());
 }
 @Test void administrativeOwnerIsNotSelectableAndCanBeRemovedFromLegacyService() throws Exception {
  var owner = staff.findByEmailIgnoreCase("dona@teste.local").orElseThrow();
  var provider = staff.findByEmailIgnoreCase("ines@clinica.local").orElseThrow();
  var session = new Cookie("CLINICA_SESSION", AuthTestSupport.login(mvc, json, owner.getEmail(), "palavra-passe-teste"));
  var team = body(mvc.perform(get("/api/owner/staff").cookie(session)).andExpect(status().isOk()));
  var view = java.util.stream.StreamSupport.stream(team.spliterator(), false)
          .filter(member -> member.get("id").asLong() == owner.getId()).findFirst().orElseThrow();
  assertEquals("OWNER", view.get("role").asText());
  assertTrue(view.get("active").asBoolean());
  assertFalse(view.get("canProvideServices").asBoolean());

  var service = treatments.findByRemovedFalseOrderByIdAsc().getFirst();
  service.getQualifiedStaff().clear();
  service.getQualifiedStaff().addAll(List.of(owner, provider));
  provider.setActive(false);
  provider.setInvitationPending(true);
  em.flush();

  var payload = json.createObjectNode().put("name", service.getName()).put("durationMinutes", 60)
          .put("priceCents", 4000).put("navigationCategory", "spa");
  payload.putArray("staffIds").add(owner.getId());
  mvc.perform(post("/api/owner/treatments").cookie(session).contentType("application/json").content(payload.toString()))
          .andExpect(status().isBadRequest());

  payload.putArray("staffIds").add(owner.getId()).add(provider.getId());
  mvc.perform(put("/api/owner/treatments/{id}", service.getId()).cookie(session).contentType("application/json").content(payload.toString()))
          .andExpect(status().isOk());

  payload.putArray("staffIds").add(provider.getId());
  mvc.perform(put("/api/owner/treatments/{id}", service.getId()).cookie(session).contentType("application/json").content(payload.toString()))
          .andExpect(status().isBadRequest());
  assertTrue(service.getQualifiedStaff().contains(owner));

  provider.setActive(true);
  provider.setInvitationPending(false);
  em.flush();
  var saved = body(mvc.perform(put("/api/owner/treatments/{id}", service.getId()).cookie(session)
          .contentType("application/json").content(payload.toString())).andExpect(status().isOk()));
  assertEquals(1, saved.get("staffIds").size());
  assertEquals(provider.getId().longValue(), saved.get("staffIds").get(0).asLong());
  assertEquals(Set.of(provider), service.getQualifiedStaff());

  payload.putArray("staffIds").add(provider.getId()).add(owner.getId());
  mvc.perform(put("/api/owner/treatments/{id}", service.getId()).cookie(session).contentType("application/json").content(payload.toString()))
          .andExpect(status().isBadRequest());
 }
}
