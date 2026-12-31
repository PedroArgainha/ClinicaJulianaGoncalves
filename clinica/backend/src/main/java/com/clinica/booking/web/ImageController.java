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
            if(isWebp(data)) {
                checkSize(webpPixels(data));
                contentType="image/webp";
            } else try(var input=ImageIO.createImageInputStream(new ByteArrayInputStream(data))) {
                var readers=ImageIO.getImageReaders(input);
                if(!readers.hasNext()) throw new ApiException(HttpStatus.BAD_REQUEST,"Escolha uma imagem PNG, JPG, GIF ou WebP válida.");
                var reader=readers.next();
                try {
                    reader.setInput(input);
                    contentType=switch(reader.getFormatName().toLowerCase(Locale.ROOT)) {
                        case "png" -> "image/png";
                        case "jpeg", "jpg" -> "image/jpeg";
                        case "gif" -> "image/gif";
                        default -> throw new ApiException(HttpStatus.BAD_REQUEST,"Escolha uma imagem PNG, JPG, GIF ou WebP.");
                    };
                    checkSize((long)reader.getWidth(0)*reader.getHeight(0));
                    // Confirmar que o ficheiro pode ser lido, em vez de confiar no nome ou no MIME enviado.
                    if(reader.read(0)==null) throw new ApiException(HttpStatus.BAD_REQUEST,"Não foi possível ler a imagem.");
                } finally { reader.dispose(); }
            }
            ImageAsset saved=images.save(new ImageAsset(contentType,data));
            return Map.of("url","/api/images/"+saved.getId());
        } catch(IOException e) { throw new ApiException(HttpStatus.BAD_REQUEST,"Não foi possível ler a imagem."); }
    }

    private static void checkSize(long pixels) {
        if(pixels>30_000_000) throw new ApiException(HttpStatus.BAD_REQUEST,"A imagem é demasiado grande. Escolha uma versão mais pequena.");
    }

    private static boolean isWebp(byte[] d) {
        return d.length>=12 && ascii(d,0).equals("RIFF") && ascii(d,8).equals("WEBP");
    }

    /** O Java não lê WebP: confirma a estrutura do ficheiro e lê as dimensões do cabeçalho. */
    private static long webpPixels(byte[] d) {
        long declared=(u8(d,4)|u8(d,5)<<8|u8(d,6)<<16|(long)u8(d,7)<<24)+8;
        if(d.length>=30 && declared<=d.length) {
            switch(ascii(d,12)) {
                case "VP8 " -> {
                    if(u8(d,23)==0x9d && u8(d,24)==0x01 && u8(d,25)==0x2a) return positive((u8(d,26)|u8(d,27)<<8)&0x3fff,(u8(d,28)|u8(d,29)<<8)&0x3fff);
                }
                case "VP8L" -> {
                    if(u8(d,20)==0x2f) return positive(1+(u8(d,21)|(u8(d,22)&0x3f)<<8),1+(u8(d,22)>>6|u8(d,23)<<2|(u8(d,24)&0x0f)<<10));
                }
                case "VP8X" -> { return positive(1+(u8(d,24)|u8(d,25)<<8|u8(d,26)<<16),1+(u8(d,27)|u8(d,28)<<8|u8(d,29)<<16)); }
                default -> { }
            }
        }
        throw new ApiException(HttpStatus.BAD_REQUEST,"Não foi possível ler a imagem.");
    }
    private static long positive(int width,int height) {
        if(width==0||height==0) throw new ApiException(HttpStatus.BAD_REQUEST,"Não foi possível ler a imagem.");
        return (long)width*height;
    }
    private static int u8(byte[] d,int i) { return d[i]&0xff; }
    private static String ascii(byte[] d,int i) { return new String(d,i,4,java.nio.charset.StandardCharsets.ISO_8859_1); }

    @GetMapping("/images/{id}")
    @Transactional(readOnly=true)
    public ResponseEntity<byte[]> image(@PathVariable UUID id) {
        ImageAsset asset=images.findById(id).orElseThrow(()->new ApiException(HttpStatus.NOT_FOUND,"Imagem não encontrada."));
        return ResponseEntity.ok().contentType(MediaType.parseMediaType(asset.getContentType()))
                .cacheControl(CacheControl.maxAge(Duration.ofDays(365)).cachePublic().immutable())
                .header("X-Content-Type-Options","nosniff").body(asset.getData());
    }
}
