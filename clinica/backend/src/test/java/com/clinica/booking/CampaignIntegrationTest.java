package com.clinica.booking;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.clinica.booking.domain.*;
import com.clinica.booking.repo.*;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import jakarta.persistence.EntityManager;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.time.*;
import java.util.*;
import java.util.concurrent.*;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.*;
import org.springframework.transaction.annotation.*;

@org.springframework.context.annotation.Import(AuthTestSupport.Config.class)
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class CampaignIntegrationTest {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired CampaignRepository campaigns;
    @Autowired TreatmentRepository treatments;
    @Autowired StaffRepository staff;
    @Autowired BookingRepository bookings;
    @Autowired EntityManager em;
    @MockitoBean Clock clock;
    @BeforeEach void time() { when(clock.instant()).thenReturn(Instant.parse("2027-07-02T10:00:00Z")); }
    private JsonNode body(ResultActions result) throws Exception {return json.readTree(result.andReturn().getResponse().getContentAsString());}
    private String login(String email,String password) throws Exception {
        return AuthTestSupport.login(mvc,json,email,password);
    }
    private String owner() throws Exception {return login("dona@teste.local","palavra-passe-teste");}
    private List<Long> ids() throws Exception {
        JsonNode data=body(mvc.perform(get("/api/services")).andExpect(status().isOk()));
        List<Long> result=new ArrayList<>();for(JsonNode s:data)result.add(s.get("id").asLong());
        for(Long id:result.subList(0,4)) {var treatment=treatments.findById(id).orElseThrow();if(treatment.getPriceCents()==0){treatment.setPriceCents(5000);treatments.saveAndFlush(treatment);}}
        return result.subList(0,4);
    }
    private Map<String,Object> payload(String name,String from,String to,boolean active,List<Long> ids) {
        Map<String,Object> data=new HashMap<>();data.put("internalName",name);data.put("title","Banner "+name);data.put("description","Texto da campanha");
        data.put("imageUrl","/images/banner.jpg");data.put("startsOn",from);data.put("endsOn",to);data.put("active",active);
        List<Map<String,Object>> offers=new ArrayList<>();for(int i=0;i<ids.size();i++)offers.add(Map.of("treatmentId",ids.get(i),"discountPercentage",10,"displayOrder",i));
        data.put("offers",offers);return data;
    }
    private ResultActions create(String token,Map<String,Object> payload) throws Exception {
        return mvc.perform(post("/api/owner/campaigns").cookie(new jakarta.servlet.http.Cookie("CLINICA_SESSION",token)).contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(payload)));
    }
    private JsonNode current() throws Exception {return body(mvc.perform(get("/api/campaigns")).andExpect(status().isOk()));}

    @Test void listsEachOfferOnceWhenTreatmentsHaveMultipleStaff() throws Exception {
        var ownerCookie = new jakarta.servlet.http.Cookie("CLINICA_SESSION", owner());
        var selected = ids().subList(0, 3);
        var qualifiedStaff = new LinkedHashSet<>(staff.findAll());
        assertTrue(qualifiedStaff.size() >= 2);
        for (Long treatmentId : selected) {
            treatments.findById(treatmentId).orElseThrow().getQualifiedStaff().addAll(qualifiedStaff);
        }
        em.flush();

        var draft = payload("Três ofertas", "2027-07-01", "2027-07-03", false, selected);
        long campaignId = body(create(ownerCookie.getValue(), draft).andExpect(status().isCreated())).get("id").asLong();
        em.flush();
        em.clear();

        var listed = body(mvc.perform(get("/api/owner/campaigns").cookie(ownerCookie)).andExpect(status().isOk())).get(0);
        List<Long> listedIds = new ArrayList<>();
        listed.get("offerIds").forEach(offerId -> listedIds.add(offerId.asLong()));
        assertEquals(selected, listedIds);
        assertEquals(3, listed.get("offers").size());

        draft.put("active", true);
        mvc.perform(put("/api/owner/campaigns/{id}", campaignId).cookie(ownerCookie)
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(draft)))
                .andExpect(status().isOk());
        em.flush();
        em.clear();
        assertEquals(3, current().get(0).get("offers").size());
    }

    @Test void persistsOrderedReferencesAndShowsLiveServiceContent() throws Exception {
        String owner=owner();List<Long> selected=ids().subList(0,3);
        long id=body(create(owner,payload("Ordem","2027-07-01","2027-07-03",true,selected)).andExpect(status().isCreated())).get("id").asLong();
        em.flush();em.clear();
        assertEquals(selected,campaigns.findById(id).orElseThrow().getOffers().stream().map(o->o.getTreatment().getId()).toList());
        List<Long> reversed=List.of(selected.get(2),selected.get(0),selected.get(1));
        mvc.perform(put("/api/owner/campaigns/{id}",id).cookie(new jakarta.servlet.http.Cookie("CLINICA_SESSION",owner)).contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(payload("Ordem nova","2027-07-01","2027-07-03",true,reversed)))).andExpect(status().isOk());
        em.flush();em.clear();
        JsonNode published=current().get(0);
        List<Long> publishedIds=new ArrayList<>();for(JsonNode offer:published.get("offers"))publishedIds.add(offer.get("treatmentId").asLong());
        assertEquals(reversed,publishedIds);
        assertFalse(published.has("internalName"));
        Treatment service=treatments.findById(reversed.get(0)).orElseThrow();service.setName("Pack permanente");service.setDescription("Inclui tratamentos definidos pela clínica.");service.setPriceCents(9900);service.setImageUrl("/images/pack.jpg");
        em.flush();em.clear();
        JsonNode offer=current().get(0).get("offers").get(0);
        assertEquals("Pack permanente",offer.get("name").asText());assertEquals(9900,offer.get("priceCents").asInt());assertEquals("/images/pack.jpg",offer.get("imageUrl").asText());
    }

    @Test void usesLisbonDateAndIncludesLastDay() throws Exception {
        String owner=owner();create(owner,payload("Um dia","2027-07-02","2027-07-02",true,ids().subList(0,1))).andExpect(status().isCreated());
        when(clock.instant()).thenReturn(Instant.parse("2027-07-01T22:59:59Z"));assertTrue(current().isEmpty());
        when(clock.instant()).thenReturn(Instant.parse("2027-07-01T23:00:00Z"));assertEquals(1,current().size());
        when(clock.instant()).thenReturn(Instant.parse("2027-07-02T22:59:59Z"));assertEquals(1,current().size());
        when(clock.instant()).thenReturn(Instant.parse("2027-07-02T23:00:00Z"));assertTrue(current().isEmpty());
    }

    @Test void rejectsOverlapsIncludingSharedEndDateAndAllowsFutureCampaigns() throws Exception {
        String owner=owner();List<Long> offers=ids().subList(0,1);
        long first=body(create(owner,payload("Primeira","2027-07-01","2027-07-10",true,offers)).andExpect(status().isCreated())).get("id").asLong();
        create(owner,payload("Futura","2027-07-11","2027-07-20",true,offers)).andExpect(status().isCreated());
        create(owner,payload("Sobreposta","2027-07-10","2027-07-11",true,offers)).andExpect(status().isConflict());
        long draft=body(create(owner,payload("Rascunho","2027-07-05","2027-07-06",false,offers)).andExpect(status().isCreated())).get("id").asLong();
        mvc.perform(patch("/api/owner/campaigns/{id}",draft).cookie(new jakarta.servlet.http.Cookie("CLINICA_SESSION",owner)).contentType(MediaType.APPLICATION_JSON).content("{\"active\":true}")).andExpect(status().isConflict());
        mvc.perform(patch("/api/owner/campaigns/{id}",first).cookie(new jakarta.servlet.http.Cookie("CLINICA_SESSION",owner)).contentType(MediaType.APPLICATION_JSON).content("{\"active\":true}")).andExpect(status().isOk());
        assertEquals(1,current().size());
    }

    @Test void validatesPublicationAndOwnerPermissions() throws Exception {
        String owner=owner(),staff=login("ines@clinica.local","demo12345");List<Long> selected=ids();
        mvc.perform(get("/api/owner/campaigns")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/owner/campaigns").cookie(new jakarta.servlet.http.Cookie("CLINICA_SESSION",staff))).andExpect(status().isForbidden());
        create(staff,payload("Proibida","2027-07-01","2027-07-02",true,selected.subList(0,1))).andExpect(status().isForbidden());
        Map<String,Object> draft=payload("Sem banner",null,null,false,selected.subList(0,1));draft.put("imageUrl","");
        long id=body(create(owner,draft).andExpect(status().isCreated())).get("id").asLong();
        mvc.perform(patch("/api/owner/campaigns/{id}",id).cookie(new jakarta.servlet.http.Cookie("CLINICA_SESSION",owner)).contentType(MediaType.APPLICATION_JSON).content("{\"active\":true}")).andExpect(status().isBadRequest());
        var missing=payload("Sem banner","2027-07-01","2027-07-02",true,selected.subList(0,1));missing.put("imageUrl","");
        long withoutImage=body(create(owner,missing).andExpect(status().isCreated())).get("id").asLong();
        assertEquals(withoutImage,current().get(0).get("id").asLong());
        mvc.perform(patch("/api/owner/campaigns/{id}",withoutImage).cookie(new jakarta.servlet.http.Cookie("CLINICA_SESSION",owner)).contentType(MediaType.APPLICATION_JSON).content("{\"active\":false}")).andExpect(status().isOk());
        mvc.perform(patch("/api/owner/campaigns/{id}",withoutImage).cookie(new jakarta.servlet.http.Cookie("CLINICA_SESSION",owner)).contentType(MediaType.APPLICATION_JSON).content("{\"active\":true}")).andExpect(status().isOk());
        create(owner,payload("Sem ofertas","2027-07-01","2027-07-02",true,List.of())).andExpect(status().isBadRequest());
        create(owner,payload("Quatro","2027-07-01","2027-07-02",false,selected)).andExpect(status().isBadRequest());
        create(owner,payload("Repetidas","2027-07-01","2027-07-02",false,List.of(selected.get(0),selected.get(0)))).andExpect(status().isBadRequest());
        create(owner,payload("Inexistente","2027-07-01","2027-07-02",false,List.of(Long.MAX_VALUE))).andExpect(status().isBadRequest());
        create(owner,payload("Datas","2027-07-03","2027-07-02",true,selected.subList(0,1))).andExpect(status().isBadRequest());
        missing.put("imageUrl","/api/images/00000000-0000-0000-0000-000000000000");create(owner,missing).andExpect(status().isBadRequest());
    }

    @Test void disablingOffersOrEndingCampaignDoesNotChangeBookingsOrServices() throws Exception {
        String owner=owner();List<Long> selected=ids().subList(0,2);
        long id=body(create(owner,payload("Conservar","2027-07-01","2027-07-02",true,selected)).andExpect(status().isCreated())).get("id").asLong();
        Booking booking=new Booking();booking.setTreatment(treatments.findById(selected.get(0)).orElseThrow());booking.setStartsAt(Instant.now().plusSeconds(86400));booking.setEndsAt(booking.getStartsAt().plusSeconds(1800));booking.setCustomerName("Reserva existente");booking.setCustomerPhone("912345678");bookings.saveAndFlush(booking);
        mvc.perform(patch("/api/owner/treatments/{id}",selected.get(0)).cookie(new jakarta.servlet.http.Cookie("CLINICA_SESSION",owner)).contentType(MediaType.APPLICATION_JSON).content("{\"active\":false}")).andExpect(status().isOk());
        assertEquals(1,current().get(0).get("offers").size());
        mvc.perform(post("/api/bookings").contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(Map.of("treatmentId",selected.get(0),"startsAt",Instant.now().plusSeconds(86400).toString(),"customerName","Teste","customerPhone","912345678")))).andExpect(status().isNotFound());
        mvc.perform(patch("/api/owner/campaigns/{id}",id).cookie(new jakarta.servlet.http.Cookie("CLINICA_SESSION",owner)).contentType(MediaType.APPLICATION_JSON).content("{\"active\":false}")).andExpect(status().isOk());
        assertTrue(current().isEmpty());assertEquals(BookingStatus.CONFIRMED,bookings.findById(booking.getId()).orElseThrow().getStatus());assertTrue(treatments.findById(selected.get(1)).orElseThrow().isActive());
    }

    private static final String WEBP_LOSSY="UklGRjQAAABXRUJQVlA4ICgAAACQAQCdASoQAAwAAUAmJZgCdLoAA5gA/uC5f+A3XxbTL+ZrY2ePwAAA",
            WEBP_LOSSLESS="UklGRh4AAABXRUJQVlA4TBEAAAAvD8ACAAdQt1rWqP+BiOh/AAA=",
            WEBP_EXTENDED="UklGRlYAAABXRUJQVlA4WAoAAAAQAAAADwAACwAAQUxQSAoAAAABB1C8iAhERP8DVlA4ICYAAACQAQCdASoQAAwAAoBCJZgCdLoAA5gA/teV/Qo2UTFP27F26CAAAA==";

    @Test void uploadedImagesPersistAndArePublicButOnlyOwnerCanUpload() throws Exception {
        String owner=owner(),staff=login("ines@clinica.local","demo12345");
        var output=new ByteArrayOutputStream();ImageIO.write(new BufferedImage(2,2,BufferedImage.TYPE_INT_RGB),"png",output);byte[] png=output.toByteArray();
        MockMultipartFile file=new MockMultipartFile("file","banner.png","image/png",png);
        mvc.perform(multipart("/api/owner/images").file(file)).andExpect(status().isUnauthorized());
        mvc.perform(multipart("/api/owner/images").file(file).cookie(new jakarta.servlet.http.Cookie("CLINICA_SESSION",staff))).andExpect(status().isForbidden());
        String url=body(mvc.perform(multipart("/api/owner/images").file(file).cookie(new jakarta.servlet.http.Cookie("CLINICA_SESSION",owner))).andExpect(status().isCreated())).get("url").asText();
        assertArrayEquals(png,mvc.perform(get(url)).andExpect(status().isOk()).andReturn().getResponse().getContentAsByteArray());
        mvc.perform(multipart("/api/owner/images").file(new MockMultipartFile("file","fake.png","image/png","<svg></svg>".getBytes())).cookie(new jakarta.servlet.http.Cookie("CLINICA_SESSION",owner))).andExpect(status().isBadRequest());
        mvc.perform(multipart("/api/owner/images").file(new MockMultipartFile("file","large.png","image/png",new byte[8*1024*1024+1])).cookie(new jakarta.servlet.http.Cookie("CLINICA_SESSION",owner))).andExpect(status().isBadRequest());
        // WebP reais nos três formatos (com perdas, sem perdas e alargado), servidos com o tipo certo.
        for(String sample:List.of(WEBP_LOSSY,WEBP_LOSSLESS,WEBP_EXTENDED)) {
            byte[] webp=Base64.getDecoder().decode(sample);
            String webpUrl=body(mvc.perform(multipart("/api/owner/images").file(new MockMultipartFile("file","foto.webp","image/webp",webp)).cookie(new jakarta.servlet.http.Cookie("CLINICA_SESSION",owner))).andExpect(status().isCreated())).get("url").asText();
            var served=mvc.perform(get(webpUrl)).andExpect(status().isOk()).andReturn().getResponse();
            assertEquals("image/webp",served.getContentType());assertArrayEquals(webp,served.getContentAsByteArray());
            byte[] cut=Arrays.copyOf(webp,webp.length/2);
            mvc.perform(multipart("/api/owner/images").file(new MockMultipartFile("file","cortada.webp","image/webp",cut)).cookie(new jakarta.servlet.http.Cookie("CLINICA_SESSION",owner))).andExpect(status().isBadRequest());
        }
        var payload=payload("Carregada","2027-07-01","2027-07-03",true,ids().subList(0,1));payload.put("imageUrl",url);create(owner,payload).andExpect(status().isCreated());assertEquals(url,current().get(0).get("imageUrl").asText());
    }

    private Map<String,Object> bookingPayload(long treatment, long offer, String starts) {
        Map<String,Object> result=new HashMap<>();result.put("treatmentId",treatment);result.put("startsAt",starts);
        result.put("customerName","Cliente da campanha");result.put("customerPhone","912345678");result.put("campaignOfferId",offer);return result;
    }

    @Test void appliesDiscountInBackendAndPreservesAgreedPriceAfterChanges() throws Exception {
        when(clock.instant()).thenReturn(Instant.parse("2027-07-01T23:30:00Z"));
        String owner=owner();long serviceId=ids().get(0);
        var service=treatments.findById(serviceId).orElseThrow();service.setPriceCents(5500);em.flush();
        var data=payload("Desconto real","2027-07-01","2027-07-04",true,List.of(serviceId));
        data.put("offers",List.of(Map.of("treatmentId",serviceId,"discountPercentage",15,"displayOrder",0)));
        long campaignId=body(create(owner,data).andExpect(status().isCreated())).get("id").asLong();
        long offer=campaigns.findById(campaignId).orElseThrow().getOffers().get(0).getId();
        JsonNode quote=body(mvc.perform(get("/api/services/{id}/quote",serviceId).param("campaignOfferId",String.valueOf(offer)).param("date","2027-07-02")).andExpect(status().isOk()));
        assertEquals(4675,quote.get("priceCents").asInt());assertEquals(5500,quote.get("originalPriceCents").asInt());
        var request=bookingPayload(serviceId,offer,"2027-07-02T09:00:00Z");request.put("priceCents",1);request.put("discountPercentage",99);request.put("expectedPriceCents",4675);
        JsonNode confirmation=body(mvc.perform(post("/api/bookings").contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(request))).andExpect(status().isCreated()));
        long bookingId=confirmation.get("id").asLong();assertEquals(4675,confirmation.get("priceCents").asInt());
        assertNull(bookings.findById(bookingId).orElseThrow().getStaff());assertEquals(5500,treatments.findById(serviceId).orElseThrow().getPriceCents());
        var tampered=bookingPayload(serviceId,offer,"2027-07-02T11:00:00Z");tampered.put("expectedPriceCents",1);
        mvc.perform(post("/api/bookings").contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(tampered))).andExpect(status().isConflict());
        Map<String,Object> regular=new HashMap<>(bookingPayload(serviceId,offer,"2027-07-02T10:00:00Z"));regular.remove("campaignOfferId");
        assertEquals(5500,body(mvc.perform(post("/api/bookings").contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(regular))).andExpect(status().isCreated())).get("priceCents").asInt());
        service.setPriceCents(7000);em.flush();
        data.put("offers",List.of(Map.of("treatmentId",serviceId,"discountPercentage",25,"displayOrder",0)));
        mvc.perform(put("/api/owner/campaigns/{id}",campaignId).cookie(new jakarta.servlet.http.Cookie("CLINICA_SESSION",owner)).contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(data))).andExpect(status().isOk());
        em.flush();em.clear();
        var saved=bookings.findById(bookingId).orElseThrow();assertEquals(4675,saved.getPriceCents());assertEquals(5500,saved.getOriginalPriceCents());assertEquals(0,saved.getDiscountPercentage().compareTo(new java.math.BigDecimal("15")));
        mvc.perform(put("/api/staff/me/bookings/{id}",bookingId).cookie(new jakarta.servlet.http.Cookie("CLINICA_SESSION",owner)).contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("treatmentId",serviceId,"startsAt","2027-07-02T09:00:00Z","customerName","Nome corrigido","customerPhone","912345678")))).andExpect(status().isBadRequest());
        assertEquals("Cliente da campanha",bookings.findById(bookingId).orElseThrow().getCustomerName());
        mvc.perform(put("/api/staff/me/bookings/{id}",bookingId).cookie(new jakarta.servlet.http.Cookie("CLINICA_SESSION",owner)).contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("treatmentId",serviceId,"startsAt","2027-07-02T09:00:00Z","customerName","Cliente da campanha","customerPhone","912345678")))).andExpect(status().isNoContent());
        assertEquals(4675,bookings.findById(bookingId).orElseThrow().getPriceCents());
        mvc.perform(delete("/api/owner/campaigns/{id}",campaignId).cookie(new jakarta.servlet.http.Cookie("CLINICA_SESSION",owner))).andExpect(status().isNoContent());
        em.flush();em.clear();assertEquals(4675,bookings.findById(bookingId).orElseThrow().getPriceCents());
    }

    @Test void rejectsExpiredMismatchedAndOutOfPeriodOffers() throws Exception {
        when(clock.instant()).thenReturn(Instant.parse("2027-07-01T23:30:00Z"));
        String owner=owner();List<Long> selected=ids();long campaign=body(create(owner,payload("Datas de tratamento","2027-07-01","2027-07-04",true,selected.subList(0,1))).andExpect(status().isCreated())).get("id").asLong();
        long offer=campaigns.findById(campaign).orElseThrow().getOffers().get(0).getId();long service=selected.get(0);
        mvc.perform(get("/api/services/{id}/quote",service).param("campaignOfferId",String.valueOf(offer)).param("date","2027-07-04")).andExpect(status().isOk());
        for(String date:List.of("2027-06-30","2027-07-05")) {
            mvc.perform(get("/api/services/{id}/quote",service).param("campaignOfferId",String.valueOf(offer)).param("date",date)).andExpect(status().isConflict());
            mvc.perform(post("/api/bookings").contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(bookingPayload(service,offer,date+"T09:00:00Z")))).andExpect(status().isConflict());
        }
        mvc.perform(post("/api/bookings").contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(bookingPayload(selected.get(1),offer,"2027-07-02T09:00:00Z")))).andExpect(status().isConflict());
        when(clock.instant()).thenReturn(Instant.parse("2027-07-04T23:00:00Z"));
        mvc.perform(post("/api/bookings").contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(bookingPayload(service,offer,"2027-07-02T09:00:00Z")))).andExpect(status().isConflict());
    }

    @Test void validatesDiscountsAndRoundsMoneyWithoutFloatingPoint() throws Exception {
        assertEquals(4675,CampaignOffer.discountedPrice(5500,new java.math.BigDecimal("15")));
        assertEquals(501,CampaignOffer.discountedPrice(1001,new java.math.BigDecimal("50")));
        assertEquals(0,CampaignOffer.discountedPrice(5500,new java.math.BigDecimal("100")));
        String owner=owner();long service=ids().get(0);
        for(String discount:List.of("0","-1","100.01","1.001")) {
            var data=payload("Desconto inválido","2027-07-01","2027-07-04",false,List.of(service));
            data.put("offers",List.of(Map.of("treatmentId",service,"discountPercentage",new java.math.BigDecimal(discount),"displayOrder",0)));
            create(owner,data).andExpect(status().isBadRequest());
        }
    }

    @Test
    @Transactional(propagation=Propagation.NOT_SUPPORTED)
    void simultaneousPublicationsCannotOverlap() throws Exception {
        String owner=owner();List<Long> offers=ids().subList(0,1);
        ExecutorService executor=Executors.newFixedThreadPool(2);CountDownLatch ready=new CountDownLatch(2),go=new CountDownLatch(1);
        try {
            Callable<Integer> action=()->{ready.countDown();assertTrue(go.await(10,TimeUnit.SECONDS));return create(owner,payload("Concurrent "+Thread.currentThread().threadId(),"2035-01-01","2035-01-31",true,offers)).andReturn().getResponse().getStatus();};
            Future<Integer> a=executor.submit(action),b=executor.submit(action);assertTrue(ready.await(10,TimeUnit.SECONDS));go.countDown();
            var statuses=new ArrayList<>(List.of(a.get(20,TimeUnit.SECONDS),b.get(20,TimeUnit.SECONDS)));Collections.sort(statuses);assertEquals(List.of(201,409),statuses);
        } finally {go.countDown();executor.shutdownNow();campaigns.deleteAll(campaigns.findAll().stream().filter(c->c.getInternalName().startsWith("Concurrent ")).toList());}
    }
}
