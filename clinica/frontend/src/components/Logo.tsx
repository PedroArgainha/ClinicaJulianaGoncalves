import { useState } from 'react';
import { site } from '@/lib/site';

/** Mostra /images/logo.png se existir; senão, o nome da clínica em letra manuscrita como na folha. */
export function Logo() {
  const [hasImage, setHasImage] = useState(true);

  if (hasImage) {
    return (
      <img
        src={site.images.logo}
        alt={site.name}
        onError={() => setHasImage(false)}
        className="h-12 w-auto sm:h-16"
      />
    );
  }

  return (
    <span className="flex flex-col items-center leading-none text-gold-deep" aria-label={site.name}>
      <span className="text-[0.62rem] font-light tracking-[0.32em] sm:text-xs">CENTRO CLÍNICO</span>
      <span className="font-script -mt-0.5 text-3xl sm:text-4xl">Juliana Gonçalves</span>
    </span>
  );
}
