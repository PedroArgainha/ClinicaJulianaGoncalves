import {useEffect,useRef} from 'react';
import {Link} from 'react-router-dom';
import {ChevronLeft,ChevronRight} from 'lucide-react';
import {Button} from '@/components/ui/button';
export type TreatmentNavigationItem={key:string;label:string;href:string};
/** Navegação nativa por toque/trackpad; nenhum estado React é atualizado durante o scroll. */
export function TreatmentCategorySlider({items,activeKey,label='Categorias de tratamentos'}:{items:TreatmentNavigationItem[];activeKey:string;label?:string}){
 const strip=useRef<HTMLDivElement>(null);
 useEffect(()=>{
  const root=strip.current;if(!root)return;
  let mounted=true;
  const reveal=()=>{if(!mounted)return;const active=root.querySelector<HTMLElement>('[aria-current="page"]');if(!active)return;const rootRect=root.getBoundingClientRect(),rect=active.getBoundingClientRect();if(rect.left<rootRect.left||rect.right>rootRect.right)root.scrollTo({left:Math.max(0,root.scrollLeft+rect.left-rootRect.left-(root.clientWidth-rect.width)/2),behavior:'instant'});};
  const observer=new ResizeObserver(reveal);observer.observe(root);reveal();void document.fonts.ready.then(reveal);
  return()=>{mounted=false;observer.disconnect();};
 },[activeKey,items]);
 function scroll(direction:number){const root=strip.current;if(root)root.scrollBy({left:direction*Math.max(180,root.clientWidth*.7),behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});}
 return <nav className="treatment-category-band" aria-label={label}>
  <div className="treatment-category-navigation">
  <Button variant="quiet" size="sm" type="button" className="treatment-slider-arrow" aria-label={`Anterior: ${label.toLocaleLowerCase('pt-PT')}`} onClick={()=>scroll(-1)}><ChevronLeft size={21}/></Button>
  <div ref={strip} className="treatment-category-strip" onKeyDown={event=>{
   if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
   const links=Array.from(event.currentTarget.querySelectorAll<HTMLAnchorElement>('a')),index=links.indexOf(document.activeElement as HTMLAnchorElement);
   const next=event.key==='Home'?0:event.key==='End'?links.length-1:Math.max(0,Math.min(links.length-1,index+(event.key==='ArrowRight'?1:-1)));
   event.preventDefault();links[next]?.focus({preventScroll:true});links[next]?.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
  }}>{items.map(item=><Link key={item.key} className="treatment-category-link" to={item.href} aria-current={activeKey===item.key?'page':undefined}>{item.label}</Link>)}</div>
  <Button variant="quiet" size="sm" type="button" className="treatment-slider-arrow" aria-label={`Seguinte: ${label.toLocaleLowerCase('pt-PT')}`} onClick={()=>scroll(1)}><ChevronRight size={21}/></Button>
  </div>
 </nav>;
}
