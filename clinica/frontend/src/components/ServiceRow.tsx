import {useState} from 'react';
import {Plus,Minus} from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Photo } from '@/components/Photo';
import { minutes, priceLabel } from '@/lib/format';
import type { Service } from '@/lib/api';
import {canBookService} from '@/lib/treatment-navigation';
import {site} from '@/lib/site';

/** Um único cartão, vertical no computador e horizontal no telemóvel. */
export function ServiceRow({service}:{service:Service}){
 const bookable=canBookService(service);
 const [expanded,setExpanded]=useState(false);
 const descriptionId=`treatment-description-${service.id}`;
 return <li className="treatment-card" data-service-id={service.id}>
  <div className="treatment-card-image"><Photo src={service.imageUrl} alt={service.name} label={service.name} className="h-full w-full"/></div>
  <div className="treatment-card-content">
   <h2 className="treatment-card-title">{service.name}</h2>
   {service.description&&<div className="treatment-card-details"><p id={descriptionId} className="treatment-card-description" data-expanded={expanded}>{service.description}</p><Button type="button" variant="link" size="sm" className="treatment-description-toggle" aria-expanded={expanded} aria-controls={descriptionId} aria-label={`${expanded?'Recolher':'Expandir'} descrição de ${service.name}`} onClick={()=>setExpanded(value=>!value)}>{expanded?<Minus size={15} aria-hidden="true"/>:<Plus size={15} aria-hidden="true"/>}</Button></div>}
  </div>
  <div className="treatment-card-footer">
    <p className="treatment-card-meta"><span className="treatment-card-price">{priceLabel(service.priceCents)}</span>{service.durationMinutes>0&&<span className="treatment-card-duration">{minutes(service.durationMinutes)}</span>}</p>
    {bookable?<Button asChild size="sm" className="treatment-card-action"><Link to={`/reservar?servico=${service.id}`} aria-label={`Reservar ${service.name}`}>Reservar</Link></Button>:<Button asChild size="sm" className="treatment-card-action"><a href={site.phoneHref} aria-label={`Pedir informações sobre ${service.name}`}>Pedir informações</a></Button>}
  </div>
 </li>;
}
