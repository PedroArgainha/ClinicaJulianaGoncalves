package com.clinica.booking.web;

import com.clinica.booking.domain.Campaign;
import com.clinica.booking.repo.CampaignRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
public class CampaignController {
  public record CampaignData(Long id, String title, String description, String imageUrl, String imageAlt,
      String ctaLabel, String ctaTarget, String campaignType, LocalDate startsOn, LocalDate endsOn,
      boolean active, int sortOrder) {
    static CampaignData of(Campaign c) {return new CampaignData(c.getId(), c.getTitle(), c.getDescription(),c.getImageUrl(),c.getImageAlt(),c.getCtaLabel(),c.getCtaTarget(),c.getCampaignType(),c.getStartsOn(),c.getEndsOn(),c.isActive(),c.getSortOrder());}
  }
  public record Payload(@NotBlank @Size(max=160) String title, @Size(max=2000) String description,
      @Size(max=500) String imageUrl, @Size(max=200) String imageAlt,
      @Size(max=80) String ctaLabel, @Size(max=500) String ctaTarget,
      String campaignType, LocalDate startsOn, LocalDate endsOn, boolean active, int sortOrder) {}
  private final CampaignRepository repository;
  public CampaignController(CampaignRepository repository) {this.repository = repository;}
  @GetMapping("/campaigns")
  @Transactional(readOnly=true)
  public List<CampaignData> publicCampaigns(){return repository.activeOn(LocalDate.now()).stream().map(CampaignData::of).toList();}
  @GetMapping("/owner/campaigns")
  public List<CampaignData> all(){return repository.findAllByOrderBySortOrderAscIdAsc().stream().map(CampaignData::of).toList();}
  @PostMapping("/owner/campaigns")
  @ResponseStatus(HttpStatus.CREATED)
  public CampaignData create(@Valid @RequestBody Payload req){return CampaignData.of(repository.save(apply(new Campaign(),req)));}
  @PutMapping("/owner/campaigns/{id}")
  @Transactional
  public CampaignData update(@PathVariable Long id,@Valid @RequestBody Payload req){
    Campaign c=repository.findById(id).orElseThrow(()->new ApiException(HttpStatus.NOT_FOUND,"Campanha não encontrada."));
    return CampaignData.of(repository.save(apply(c,req)));
  }
  @DeleteMapping("/owner/campaigns/{id}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  public void delete(@PathVariable Long id){if(!repository.existsById(id))throw new ApiException(HttpStatus.NOT_FOUND,"Campanha não encontrada.");repository.deleteById(id);}
  private static Campaign apply(Campaign c,Payload p){
    if(p.startsOn()!=null && p.endsOn()!=null && p.endsOn().isBefore(p.startsOn()))throw new ApiException(HttpStatus.BAD_REQUEST,"A data de fim é anterior à de início.");
    String type=p.campaignType()==null?"INSTITUTIONAL":p.campaignType();
    if(!List.of("INSTITUTIONAL","THEMATIC","PROMOTION").contains(type))throw new ApiException(HttpStatus.BAD_REQUEST,"Tipo de campanha inválido.");
    if(p.imageUrl()!=null && !p.imageUrl().isBlank() && !(p.imageUrl().startsWith("/images/") || p.imageUrl().startsWith("https://")))throw new ApiException(HttpStatus.BAD_REQUEST,"Imagem inválida.");
    if(p.ctaTarget()!=null && !p.ctaTarget().isBlank() && !(p.ctaTarget().startsWith("/") && !p.ctaTarget().startsWith("//")))throw new ApiException(HttpStatus.BAD_REQUEST,"O destino deve ser uma rota interna.");
    c.setTitle(p.title().trim());c.setDescription(p.description());c.setImageUrl(p.imageUrl());c.setImageAlt(p.imageAlt());c.setCtaLabel(p.ctaLabel());c.setCtaTarget(p.ctaTarget());c.setCampaignType(type);c.setStartsOn(p.startsOn());c.setEndsOn(p.endsOn());c.setActive(p.active());c.setSortOrder(p.sortOrder());return c;
  }
}
