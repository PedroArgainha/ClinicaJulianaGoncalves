package com.clinica.booking.repo;

import com.clinica.booking.domain.ImageAsset;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ImageAssetRepository extends JpaRepository<ImageAsset, UUID> {}
