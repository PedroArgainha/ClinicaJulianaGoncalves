package com.clinica.booking.domain;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "image_assets")
public class ImageAsset {
    @Id @GeneratedValue(strategy = GenerationType.UUID) private UUID id;
    @Column(name = "content_type", nullable = false, length = 30) private String contentType;
    @Column(nullable = false, columnDefinition = "bytea") private byte[] data;
    @Column(name = "created_at", nullable = false) private Instant createdAt = Instant.now();
    protected ImageAsset() {}
    public ImageAsset(String contentType, byte[] data) { this.contentType=contentType;this.data=data; }
    public UUID getId() { return id; }
    public String getContentType() { return contentType; }
    public byte[] getData() { return data; }
}
