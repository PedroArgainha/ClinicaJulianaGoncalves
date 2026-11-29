package com.clinica.booking;
import static org.junit.jupiter.api.Assertions.*;
import java.sql.DriverManager;
import java.util.UUID;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
class WeekdayAvailabilityMigrationTest {
 @Test void convertsLegacyDefaultsAndPreservesCustomHours()throws Exception {
  String url="jdbc:h2:mem:weekday_"+UUID.randomUUID()+";MODE=PostgreSQL;DB_CLOSE_DELAY=-1";
  Flyway.configure().dataSource(url,"sa","").target("15").load().migrate();
  try(var c=DriverManager.getConnection(url,"sa","");var sql=c.createStatement()){
   sql.executeUpdate("INSERT INTO staff(id,name,email,password_hash,role,active) VALUES(700,'Teste','weekday@example.test','unused','STAFF',true)");
   sql.executeUpdate("INSERT INTO availability(staff_id,day_of_week,start_time,end_time) VALUES(700,1,'09:00','13:00'),(700,1,'14:00','18:00'),(700,2,'11:00','16:00'),(700,3,'09:00','13:00'),(700,6,'09:00','13:00'),(700,6,'14:00','18:00')");
  }
  Flyway.configure().dataSource(url,"sa","").load().migrate();
  try(var c=DriverManager.getConnection(url,"sa","");var sql=c.createStatement();var r=sql.executeQuery("SELECT day_of_week,start_time,end_time FROM availability WHERE staff_id=700 ORDER BY day_of_week,start_time")){
   assertTrue(r.next());assertEquals(1,r.getInt(1));assertEquals("10:00:00",r.getString(2));assertEquals("20:00:00",r.getString(3));
   assertTrue(r.next());assertEquals(2,r.getInt(1));assertEquals("11:00:00",r.getString(2));assertEquals("16:00:00",r.getString(3));
   assertTrue(r.next());assertEquals(3,r.getInt(1));assertEquals("09:00:00",r.getString(2));assertEquals("13:00:00",r.getString(3));
   assertTrue(r.next());assertEquals(6,r.getInt(1));assertEquals("09:00:00",r.getString(2));
   assertTrue(r.next());assertEquals(6,r.getInt(1));assertEquals("14:00:00",r.getString(2));assertFalse(r.next());
  }
 }
}
