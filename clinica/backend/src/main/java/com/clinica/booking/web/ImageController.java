package com.clinica.booking.web;

import com.clinica.booking.domain.ImageAsset;
import com.clinica.booking.repo.ImageAssetRepository;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.time.Duration;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import javax.imageio.ImageIO;
import org.springframework.http.*;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api")
public class ImageController {
    private final ImageAssetRepository images;
    public ImageController(ImageAssetRepository images) { this.images=images; }

    @PostMapping(value="/owner/images", consumes=MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String,String> upload(@RequestParam MultipartFile file) {
        if(file.isEmpty() || file.getSize()>8*1024*1024) throw new ApiException(HttpStatus.BAD_REQUEST,"Escolha uma imagem até 8 MB.");
        try {
            byte[] data=file.getBytes();
            String contentType;
            try(var input=ImageIO.createImageInputStream(new ByteArrayInputStream(data))) {
                var readers=ImageIO.getImageReaders(input);
                if(!readers.hasNext()) throw new ApiException(HttpStatus.BAD_REQUEST,"Escolha uma imagem PNG, JPG ou GIF válida.");
                var reader=readers.next();
                try {
                    reader.setInput(input);
                    contentType=switch(reader.getFormatName().toLowerCase(Locale.ROOT)) {
                        case "png" -> "image/png";
                        case "jpeg", "jpg" -> "image/jpeg";
                        case "gif" -> "image/gif";
                        default -> throw new ApiException(HttpStatus.BAD_REQUEST,"Escolha uma imagem PNG, JPG ou GIF.");
                    };
                    if((long)reader.getWidth(0)*reader.getHeight(0)>30_000_000) throw new ApiException(HttpStatus.BAD_REQUEST,"A imagem é demasiado grande. Escolha uma versão mais pequena.");
                    // Confirmar que o ficheiro pode ser lido, em vez de confiar no nome ou no MIME enviado.
                    if(reader.read(0)==null) throw new ApiException(HttpStatus.BAD_REQUEST,"Não foi possível ler a imagem.");
                } finally { reader.dispose(); }
            }
            ImageAsset saved=images.save(new ImageAsset(contentType,data));
            return Map.of("url","/api/images/"+saved.getId());
        } catch(IOException e) { throw new ApiException(HttpStatus.BAD_REQUEST,"Não foi possível ler a imagem."); }
    }

    @GetMapping("/images/{id}")
    @Transactional(readOnly=true)
    public ResponseEntity<byte[]> image(@PathVariable UUID id) {
        ImageAsset asset=images.findById(id).orElseThrow(()->new ApiException(HttpStatus.NOT_FOUND,"Imagem não encontrada."));
        return ResponseEntity.ok().contentType(MediaType.parseMediaType(asset.getContentType()))
                .cacheControl(CacheControl.maxAge(Duration.ofDays(365)).cachePublic().immutable())
                .header("X-Content-Type-Options","nosniff").body(asset.getData());
    }
}
