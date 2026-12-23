package com.clinica.booking;
import static org.junit.jupiter.api.Assertions.*;
import java.sql.DriverManager;
import java.util.UUID;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
class WeekdayAvailabilityMigrationTest {
 @Test void completesOnlyUnmodifiedOldWeeklyDefaults()throws Exception {
  String url="jdbc:h2:mem:saturday_"+UUID.randomUUID()+";MODE=PostgreSQL;DB_CLOSE_DELAY=-1";
  Flyway.configure().dataSource(url,"sa","").target("17").load().migrate();
  try(var c=DriverManager.getConnection(url,"sa","");var sql=c.createStatement()){
   sql.executeUpdate("INSERT INTO staff(id,name,email,password_hash,role,active) VALUES(701,'Padrão','default@example.test','unused','STAFF',true),(702,'Personalizado','custom@example.test','unused','STAFF',true),(703,'Sábado','saturday@example.test','unused','STAFF',true)");
   for(int day=1;day<=5;day++){
    sql.executeUpdate("INSERT INTO availability(staff_id,day_of_week,start_time,end_time) VALUES(701,"+day+",'10:00','20:00'),(702,"+day+",'11:00','20:00'),(703,"+day+",'10:00','20:00')");
   }
   sql.executeUpdate("INSERT INTO availability(staff_id,day_of_week,start_time,end_time) VALUES(703,6,'10:00','12:00')");
  }
  Flyway.configure().dataSource(url,"sa","").load().migrate();
  try(var c=DriverManager.getConnection(url,"sa","");var sql=c.createStatement();var r=sql.executeQuery("SELECT staff_id,start_time,end_time FROM availability WHERE day_of_week=6 ORDER BY staff_id")){
   assertTrue(r.next());assertEquals(701,r.getInt(1));assertEquals("09:00:00",r.getString(2));assertEquals("18:00:00",r.getString(3));
   assertTrue(r.next());assertEquals(703,r.getInt(1));assertEquals("10:00:00",r.getString(2));assertEquals("12:00:00",r.getString(3));assertFalse(r.next());
  }
 }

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
