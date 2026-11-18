package com.clinica.booking.service;

import com.clinica.booking.web.ApiException;
import org.springframework.http.HttpStatus;

public final class ImageReferences {
    private ImageReferences() {}
    public static String clean(String raw) {
        if(raw==null || raw.isBlank()) return null;
        String value=raw.trim();
        if(!(value.startsWith("/images/") || value.matches("/api/images/[0-9a-fA-F-]{36}") || value.startsWith("https://")))
            throw new ApiException(HttpStatus.BAD_REQUEST,"Escolha uma imagem válida.");
        return value;
    }
}
