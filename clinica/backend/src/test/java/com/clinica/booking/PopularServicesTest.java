package com.clinica.booking;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.clinica.booking.domain.*;
import com.clinica.booking.repo.*;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.Instant;
import java.util.*;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

@org.springframework.context.annotation.Import(AuthTestSupport.Config.class)
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class PopularServicesTest {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired TreatmentRepository treatments;
    @Autowired BookingRepository bookings;
    @Autowired StaffRepository staff;

    private Treatment treatment(String name, boolean active, boolean qualified) {
        var owner=staff.findAll().stream().filter(Staff::isActive).findFirst().orElseThrow();
        Treatment t=new Treatment();t.setName(name);t.setStaff(owner);t.setActive(active);t.setDurationMinutes(30);
        if(qualified)t.getQualifiedStaff().add(owner);
        return treatments.saveAndFlush(t);
    }
    private void reservations(Treatment t,int count,BookingStatus status) {
        for(int i=0;i<count;i++) {
            Booking b=new Booking();b.setTreatment(t);b.setStartsAt(Instant.parse("2027-01-04T10:00:00Z").plusSeconds(i*3600L));
            b.setEndsAt(b.getStartsAt().plusSeconds(1800));b.setCustomerName("Cliente de teste");b.setStatus(status);bookings.save(b);
        }
        bookings.flush();
    }
    @Test void ranksRealConfirmedBookingsAndExcludesUnavailableServices() throws Exception {
        bookings.deleteAll();
        var first=treatment("Primeiro",true,true);var second=treatment("Segundo",true,true);var third=treatment("Terceiro",true,true);
        var fourth=treatment("Quarto",true,true);var disabled=treatment("Desativado",false,true);var unavailable=treatment("Sem habilitações",true,false);
        reservations(first,4,BookingStatus.CONFIRMED);reservations(second,3,BookingStatus.CONFIRMED);
        reservations(third,3,BookingStatus.CONFIRMED);reservations(fourth,1,BookingStatus.CONFIRMED);
        reservations(fourth,10,BookingStatus.CANCELLED);reservations(disabled,9,BookingStatus.CONFIRMED);reservations(unavailable,8,BookingStatus.CONFIRMED);
        var response=mvc.perform(get("/api/services/popular")).andExpect(status().isOk()).andReturn().getResponse();
        var result=json.readTree(response.getContentAsString());
        assertEquals(4,result.size());
        assertEquals(first.getId(),result.get(0).get("id").longValue());
        assertEquals(second.getId(),result.get(1).get("id").longValue());
        assertEquals(third.getId(),result.get(2).get("id").longValue());
        assertEquals(fourth.getId(),result.get(3).get("id").longValue());
        assertFalse(result.toString().contains("customerName"));
    }
    @Test void returnsNoInventedRankingWithoutConfirmedBookings() throws Exception {
        bookings.deleteAll();
        var t=treatment("Só cancelamentos",true,true);reservations(t,2,BookingStatus.CANCELLED);
        var response=mvc.perform(get("/api/services/popular")).andExpect(status().isOk()).andReturn().getResponse();
        assertEquals(0,json.readTree(response.getContentAsString()).size());
    }
}
