package com.clinica.booking;
import static org.junit.jupiter.api.Assertions.*;
import java.sql.DriverManager;
import java.util.UUID;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
class AuthMigrationTest {
 @Test void upgradesOriginalV12WithoutRepairOrDataLoss()throws Exception{
  for(boolean columnAlreadyPresent:new boolean[]{false,true}){
   String url="jdbc:h2:mem:auth_upgrade_"+UUID.randomUUID()+";MODE=PostgreSQL;DB_CLOSE_DELAY=-1";
   Flyway.configure().dataSource(url,"sa","").target("12").load().migrate();
   try(var c=DriverManager.getConnection(url,"sa","");var sql=c.createStatement()){
    try(var result=sql.executeQuery("select \"checksum\" from \"flyway_schema_history\" where \"version\"='12'")){assertTrue(result.next());assertEquals(1420273967,result.getInt(1));}
    sql.executeUpdate("insert into staff(id,name,email,password_hash,role,active) values (700,'Juliana','migration@example.test','existing-hash','OWNER',true)");
    sql.executeUpdate("insert into auth_credentials(token_hash,staff_id,kind,account_version,created_at,expires_at,last_used_at,attempts) values ('preserved-token-hash',700,'SESSION',0,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP,0)");
    if(columnAlreadyPresent)sql.executeUpdate("alter table auth_credentials add column binding_hash varchar(64)");
   }
   var flyway=Flyway.configure().dataSource(url,"sa","").load();flyway.migrate();flyway.validate();
   try(var c=DriverManager.getConnection(url,"sa","");var sql=c.createStatement();var result=sql.executeQuery("select c.token_hash,c.binding_hash,s.password_hash from auth_credentials c join staff s on s.id=c.staff_id where s.id=700")){
    assertTrue(result.next());assertEquals("preserved-token-hash",result.getString(1));assertNull(result.getString(2));assertEquals("existing-hash",result.getString(3));
   }
  }
 }
}
