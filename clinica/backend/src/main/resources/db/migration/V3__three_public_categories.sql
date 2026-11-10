-- Reorganização editorial sem apagar tratamentos nem reservas.
-- Reaproveita os IDs existentes para preservar referências.
update categories set name = 'Medicina Tradicional Chinesa e Terapias',
 description = 'Medicina tradicional chinesa, terapias manuais e terapias energéticas.', sort_order = 1
 where name = 'Medicina Tradicional Chinesa';
update categories set name = 'Rituais Estéticos',
 description = 'Bronzeado, hidromassagem, massagem de relaxamento e rituais SPA.', sort_order = 3
 where name = 'Terapias Energéticas';
update treatments set category_id = (select id from categories where name = 'Medicina Tradicional Chinesa e Terapias' order by id limit 1)
 where category_id in (select id from categories where name = 'Rituais Estéticos')
 and name in ('Reiki', 'Kinesiologia psicoemocional', 'Método «Renascer»');
update treatments set category_id = (select id from categories where name = 'Rituais Estéticos' order by id limit 1)
 where name in ('Bronzeado Sunbiotan', 'Ritual SPA: hidromassagem', 'Ritual SPA: massagem')
 and exists (select 1 from categories where name = 'Rituais Estéticos');
update categories set sort_order = 2 where name = 'Estética Avançada';
