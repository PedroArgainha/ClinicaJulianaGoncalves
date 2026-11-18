package com.clinica.booking;

import static org.junit.jupiter.api.Assertions.*;
import java.sql.DriverManager;
import java.util.UUID;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;

class CampaignMigrationTest {
    @Test void preservesLegacyBannerAsDraftWithoutInventingOffers() throws Exception {
        String url="jdbc:h2:mem:campaign_migration_"+UUID.randomUUID()+";MODE=PostgreSQL;DB_CLOSE_DELAY=-1";
        Flyway.configure().dataSource(url,"sa","").target("7").load().migrate();
        try(var connection=DriverManager.getConnection(url,"sa","");var sql=connection.createStatement()) {
            sql.executeUpdate("insert into campaigns(title,description,image_url,cta_label,cta_target,active) values ('Banner anterior','Conteúdo original','/images/old.jpg','Saber mais','/servicos',true)");
        }
        Flyway.configure().dataSource(url,"sa","").load().migrate();
        try(var connection=DriverManager.getConnection(url,"sa","");var sql=connection.createStatement();var result=sql.executeQuery("select internal_name,title,description,image_url,cta_target,active from campaigns")) {
            assertTrue(result.next());assertEquals("Banner anterior",result.getString("internal_name"));assertEquals("Conteúdo original",result.getString("description"));assertEquals("/images/old.jpg",result.getString("image_url"));assertEquals("/servicos",result.getString("cta_target"));assertFalse(result.getBoolean("active"));assertFalse(result.next());
        }
    }
    @Test void preservesV8OffersAndLeavesHistoricalBookingPricesUnknown() throws Exception {
        String url="jdbc:h2:mem:discount_migration_"+UUID.randomUUID()+";MODE=PostgreSQL;DB_CLOSE_DELAY=-1";
        Flyway.configure().dataSource(url,"sa","").target("8").load().migrate();
        try(var connection=DriverManager.getConnection(url,"sa","");var sql=connection.createStatement()) {
            sql.executeUpdate("insert into staff(id,name,email,password_hash,role,active) values (1,'Teste','teste@example.test','hash','OWNER',true)");
            sql.executeUpdate("insert into treatments(id,name,duration_minutes,price_cents,active,staff_id) values (1,'Serviço existente',60,5500,true,1)");
            sql.executeUpdate("insert into campaigns(id,internal_name,title,active) values (1,'Anterior','Conteúdo anterior',true)");
            sql.executeUpdate("insert into campaign_offers(campaign_id,offer_order,treatment_id) values (1,0,1)");
            sql.executeUpdate("insert into bookings(id,treatment_id,starts_at,ends_at,customer_name,status,created_at) values (1,1,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP,'Cliente','CONFIRMED',CURRENT_TIMESTAMP)");
        }
        Flyway.configure().dataSource(url,"sa","").load().migrate();
        try(var connection=DriverManager.getConnection(url,"sa","");var sql=connection.createStatement()) {
            try(var rows=sql.executeQuery("select id,treatment_id,discount_percentage from campaign_offers")) {assertTrue(rows.next());assertNotNull(rows.getObject("id"));assertEquals(1,rows.getLong("treatment_id"));assertEquals(0,rows.getBigDecimal("discount_percentage").signum());}
            try(var rows=sql.executeQuery("select price_cents,original_price_cents,status from bookings where id=1")) {assertTrue(rows.next());assertNull(rows.getObject("price_cents"));assertNull(rows.getObject("original_price_cents"));assertEquals("CONFIRMED",rows.getString("status"));}
            try(var rows=sql.executeQuery("select price_cents from treatments where id=1")) {assertTrue(rows.next());assertEquals(5500,rows.getInt(1));}
            try(var rows=sql.executeQuery("select title,active from campaigns where id=1")) {assertTrue(rows.next());assertEquals("Conteúdo anterior",rows.getString("title"));assertFalse(rows.getBoolean("active"));}
        }
    }

}
