import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Photo } from '@/components/Photo';
import { minutes, priceLabel } from '@/lib/format';
import type { Service } from '@/lib/api';

/** Um serviço na lista: fotografia, nome, descrição curta, duração, preço e botão de reserva. */
export function ServiceRow({ service }: { service: Service }) {
  return (
    <li className="grid grid-cols-[6rem_minmax(0,1fr)] items-center gap-x-4 gap-y-3 py-5 sm:grid-cols-[9rem_minmax(0,1fr)_auto] sm:gap-x-6">
      <div className="h-24 w-24 overflow-hidden sm:h-36 sm:w-36">
        <Photo src={service.imageUrl} alt={service.name} label={service.name} className="h-full w-full" />
      </div>

      <div>
        <h4 className="text-lg font-medium leading-snug">{service.name}</h4>
        {service.description && (
          <p className="mt-1 max-w-[52ch] text-sm font-light text-muted-foreground">{service.description}</p>
        )}
        <p className="mt-2 text-sm text-muted-foreground">
          {minutes(service.durationMinutes)}
        </p>
      </div>

      <div className="col-span-2 flex items-center justify-between gap-3 sm:col-span-1 sm:flex-col sm:items-end sm:justify-center">
        <p className="font-semibold">{priceLabel(service.priceCents)}</p>
        <Button asChild size="sm">
          <Link to={`/reservar?servico=${service.id}`} aria-label={`Reservar ${service.name}`}>
            Reservar
          </Link>
        </Button>
      </div>
    </li>
  );
}
