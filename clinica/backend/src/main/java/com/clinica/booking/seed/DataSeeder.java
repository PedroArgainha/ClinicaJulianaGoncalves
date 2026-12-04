package com.clinica.booking.seed;

import com.clinica.booking.config.AppProperties;
import com.clinica.booking.domain.Category;
import com.clinica.booking.domain.Role;
import com.clinica.booking.domain.Staff;
import com.clinica.booking.domain.Treatment;
import com.clinica.booking.repo.CategoryRepository;
import com.clinica.booking.repo.StaffRepository;
import com.clinica.booking.repo.TreatmentRepository;
import com.clinica.booking.service.StaffService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Na primeira arrancada (base de dados vazia) cria a conta da dona a partir de OWNER_EMAIL / OWNER_PASSWORD.
 * Com SEED_DEMO=true cria ainda as 3 categorias, os serviços da folha da clínica e uma colaboradora de exemplo.
 *
 * Atenção: durações, descrições e colaboradoras de cada serviço são provisórias, e os preços ficam a 0
 * (o site mostra "Sob consulta"). Acertar tudo com a clínica antes de publicar.
 */
@Component
public class DataSeeder implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(DataSeeder.class);
    private static final String DEMO_PASSWORD = "demo12345";

    private final AppProperties props;
    private final StaffRepository staff;
    private final TreatmentRepository treatments;
    private final CategoryRepository categories;
    private final StaffService staffService;

    public DataSeeder(
            AppProperties props,
            StaffRepository staff,
            TreatmentRepository treatments,
            CategoryRepository categories,
            StaffService staffService) {
        this.props = props;
        this.staff = staff;
        this.treatments = treatments;
        this.categories = categories;
        this.staffService = staffService;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (staff.count() > 0) {
            return;
        }
        if (props.ownerEmail().isBlank() || props.ownerPassword().isBlank()) {
            log.warn("Base de dados vazia e OWNER_EMAIL/OWNER_PASSWORD não definidos: ninguém conseguirá entrar.");
            return;
        }

        if (props.ownerPassword().length() < 12
                || props.ownerPassword().getBytes(java.nio.charset.StandardCharsets.UTF_8).length > 72) {
            throw new IllegalStateException("OWNER_PASSWORD deve ter pelo menos 12 caracteres e até 72 bytes.");
        }

        String ownerName = props.ownerName().isBlank() ? "Administração" : props.ownerName().trim();
        Staff owner = staffService.create(ownerName, props.ownerEmail(), props.ownerPassword(), Role.OWNER);
        log.info("Conta da dona criada: {}", owner.getEmail());

        if (!props.seedDemo()) {
            return;
        }

        Staff ines = staffService.create("Inês", "ines@clinica.local", DEMO_PASSWORD, Role.STAFF);

        Category mtc = category(
                "Medicina Tradicional Chinesa e Terapias",
                "Terapias de origem oriental para aliviar a dor e reequilibrar o corpo.",
                "/images/categorias/medicina-tradicional-chinesa.jpg",
                1);
        Category estetica = category(
                "Estética Avançada",
                "Tecnologia e técnicas manuais para o corpo e o rosto.",
                "/images/categorias/estetica-avancada.jpg",
                2);
        Category rituais = category(
                "Rituais Estéticos",
                "SPA, bronzeado, hidromassagem e massagem de relaxamento.",
                "/images/categorias/rituais-esteticos.jpg",
                3);

        treatment(owner, mtc, "Osteopatia", "Avaliação e técnicas manuais para o corpo e a postura.", 45);
        treatment(owner, mtc, "Tratamento da dor", "Sessão dirigida à zona que lhe causa desconforto.", 45);
        treatment(owner, mtc, "Acupuntura", "Agulhas finas em pontos específicos, segundo a medicina tradicional chinesa.", 45);
        treatment(owner, mtc, "Massagem terapêutica", "Massagem focada nas tensões musculares.", 50);
        treatment(owner, mtc, "Reflexologia", "Pressão em pontos do pé associados às várias zonas do corpo.", 40);
        treatment(owner, mtc, "Auriculoterapia", "Estímulo de pontos da orelha.", 30);
        treatment(owner, mtc, "Mesoterapia osteoarticular", "Microinjeções localizadas junto às articulações.", 30);

        treatment(ines, estetica, "Depilação definitiva laser Led", "Redução progressiva dos pelos, por sessões.", 30);
        treatment(ines, estetica, "Cavitação", "Ultrassons aplicados em zonas de gordura localizada.", 45);
        treatment(ines, estetica, "Rádio-frequência", "Calor controlado para a firmeza da pele.", 45);
        treatment(ines, estetica, "Lipo laser", "Laser de baixa intensidade para modelar o corpo.", 45);
        treatment(ines, estetica, "Pressoterapia", "Compressão sequencial das pernas.", 40);
        treatment(ines, estetica, "Mesoterapia estética", "Microinjeções com ativos para o rosto ou o corpo.", 30);
        treatment(ines, estetica, "Body Sculpt EMS", "Estimulação muscular elétrica para tonificar.", 30);
        treatment(ines, estetica, "Massagem modeladora", "Manobras firmes para modelar e tonificar.", 50);
        treatment(ines, estetica, "Drenagem linfática", "Movimentos suaves para ajudar a reduzir a retenção de líquidos.", 60);
        treatment(ines, estetica, "Tratamento corpo/rosto", "Limpeza e hidratação à medida da sua pele.", 60);
        treatment(ines, rituais, "Bronzeado Sunbiotan", "Bronzeado sem exposição solar.", 30);
        treatment(ines, rituais, "Ritual SPA: hidromassagem", "Banho de hidromassagem para relaxar.", 45);
        treatment(ines, rituais, "Ritual SPA: massagem", "Massagem de relaxamento, em ambiente de spa.", 60);

        treatment(owner, mtc, "Reiki", "Sessão de relaxamento por imposição de mãos.", 45);
        treatment(owner, mtc, "Kinesiologia psicoemocional", "Sessão guiada para trabalhar o equilíbrio emocional.", 60);
        treatment(owner, mtc, "Método «Renascer»", "Método criado por Juliana Gonçalves.", 60);

        log.info("Dados de exemplo criados. Colaboradora: ines@clinica.local (palavra-passe: {}).", DEMO_PASSWORD);
    }

    private Category category(String name, String description, String imageUrl, int order) {
        Category c = new Category();
        c.setName(name);
        c.setDescription(description);
        c.setImageUrl(imageUrl);
        c.setSortOrder(order);
        return categories.save(c);
    }

    private void treatment(Staff therapist, Category category, String name, String description, int minutes) {
        Treatment t = new Treatment();
        t.setName(name);
        t.setDescription(description);
        t.setDurationMinutes(minutes);
        t.setPriceCents(0);
        t.setStaff(therapist);
        t.getQualifiedStaff().add(therapist);
        t.setCategory(category);
        treatments.save(t);
    }
}
