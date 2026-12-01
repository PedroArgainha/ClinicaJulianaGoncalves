import type { CSSProperties } from 'react';
import {Clock3} from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Photo } from '@/components/Photo';
import { TreatmentDescription } from '@/components/TreatmentDescription';
import { minutes, priceLabel } from '@/lib/format';
import type { Service } from '@/lib/api';
import {canBookService} from '@/lib/treatment-navigation';
import {site} from '@/lib/site';

/** Um único cartão, vertical, com apresentação adaptada ao computador e ao telemóvel. */
export function ServiceRow({service,style}:{service:Service;style?:CSSProperties}){
 const bookable=canBookService(service);
 return <li className="treatment-card" data-service-id={service.id} style={style}>
  <div className="treatment-card-summary">
   <div className="treatment-card-image"><Photo src={service.imageUrl} alt={service.name} label={service.name} className="h-full w-full"/></div>
   <p className="treatment-card-meta"><span className="treatment-card-price">{priceLabel(service.priceCents)}</span>{service.durationMinutes>0&&<span className="treatment-card-duration"><Clock3 size={16} className="treatment-duration-icon" aria-hidden="true"/>{minutes(service.durationMinutes)}</span>}</p>
  </div>
  <div className="treatment-card-content">
   <h2 className="treatment-card-title">{service.name}</h2>
   {service.description&&<TreatmentDescription description={service.description} name={service.name}/>}
  </div>
  <div className="treatment-card-footer">

    {bookable?<Button asChild size="sm" className="treatment-card-action"><Link to={`/reservar?servico=${service.id}`} aria-label={`Agendar ${service.name}`}>Agendar</Link></Button>:<Button asChild size="sm" className="treatment-card-action"><a href={site.phoneHref} aria-label={`Pedir informações sobre ${service.name}`}>Pedir informações</a></Button>}
  </div>
 </li>;
}
