package com.clinica.booking;

import static org.junit.jupiter.api.Assertions.*;
import com.clinica.booking.repo.TreatmentRepository;
import com.clinica.booking.service.SlotService;
import jakarta.persistence.EntityManagerFactory;
import java.time.LocalDate;
import org.hibernate.SessionFactory;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest @ActiveProfiles("test") @Transactional
class MonthlyAvailabilityPerformanceTest {
 @Autowired SlotService slots; @Autowired TreatmentRepository treatments; @Autowired EntityManagerFactory emf;
 @Test void monthlyAvailabilityAvoidsQueryingEachTimeSlot(){
  var treatment=treatments.findByActiveTrueAndStaffActiveTrueOrderByIdAsc().get(0);
  var statistics=emf.unwrap(SessionFactory.class).getStatistics();boolean enabled=statistics.isStatisticsEnabled();statistics.setStatisticsEnabled(true);statistics.clear();
  try{
   long start=System.nanoTime();var result=slots.freeDays(treatment,LocalDate.now().plusMonths(2).withDayOfMonth(1),28);
   long queries=statistics.getPrepareStatementCount();
   System.out.println("MONTHLY_AVAILABILITY queries="+queries+" elapsedMs="+(System.nanoTime()-start)/1_000_000);
   assertEquals(28,result.size());
   assertTrue(queries<100,"As consultas não devem crescer com cada horário candidato: "+queries);
   for(var day:result)assertEquals(slots.freeSlots(treatment,day.date()).size(),day.free());
  }finally{statistics.setStatisticsEnabled(enabled);}
 }
}
