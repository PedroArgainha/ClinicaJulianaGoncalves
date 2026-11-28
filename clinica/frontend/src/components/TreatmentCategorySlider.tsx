import {useEffect,useId,useRef,useState} from 'react';
import {Link} from 'react-router-dom';
import {ChevronLeft,ChevronRight,ChevronDown} from 'lucide-react';
import {Button} from '@/components/ui/button';
export type TreatmentNavigationItem={key:string;label:string;href:string};
/** Navegação nativa por toque/trackpad; nenhum estado React é atualizado durante o scroll. */
export function TreatmentCategorySlider({items,activeKey,label='Categorias de tratamentos'}:{items:TreatmentNavigationItem[];activeKey:string;label?:string}){
 const strip=useRef<HTMLDivElement>(null);
 const mobileRoot=useRef<HTMLDivElement>(null),trigger=useRef<HTMLButtonElement>(null);
 const [menuOpen,setMenuOpen]=useState(false);
 const menuId=useId();
 const active=items.find(item=>item.key===activeKey)??items[0];
 useEffect(()=>setMenuOpen(false),[activeKey]);
 useEffect(()=>{
  if(!menuOpen)return;
  const close=(event:PointerEvent)=>{if(!mobileRoot.current?.contains(event.target as Node))setMenuOpen(false);};
  document.addEventListener('pointerdown',close);return()=>document.removeEventListener('pointerdown',close);
 },[menuOpen]);
 useEffect(()=>{
  const root=strip.current;if(!root)return;
  let mounted=true;
  const reveal=()=>{if(!mounted)return;const active=root.querySelector<HTMLElement>('[aria-current="page"]');if(!active)return;const rootRect=root.getBoundingClientRect(),rect=active.getBoundingClientRect();if(rect.left<rootRect.left||rect.right>rootRect.right)root.scrollTo({left:Math.max(0,root.scrollLeft+rect.left-rootRect.left-(root.clientWidth-rect.width)/2),behavior:'instant'});};
  const observer=new ResizeObserver(reveal);observer.observe(root);reveal();void document.fonts.ready.then(reveal);
  return()=>{mounted=false;observer.disconnect();};
 },[activeKey,items]);
 function scroll(direction:number){const root=strip.current;if(root)root.scrollBy({left:direction*Math.max(180,root.clientWidth*.7),behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});}
 return <nav aria-label={label}>
  <div ref={mobileRoot} className="treatment-category-mobile" onKeyDown={event=>{if(event.key==='Escape'&&menuOpen){event.preventDefault();setMenuOpen(false);trigger.current?.focus({preventScroll:true});}}}>
   <p className="treatment-mobile-category-label">{label}</p>
   <Button ref={trigger} type="button" variant="quiet" className="treatment-category-trigger" aria-expanded={menuOpen} aria-controls={menuId} onClick={()=>setMenuOpen(value=>!value)}><span>{active?.label}</span><ChevronDown size={18} aria-hidden="true" className={menuOpen?'rotate-180':''}/></Button>
   {menuOpen&&<div id={menuId} className="treatment-category-menu">{items.map(item=><Button key={item.key} asChild variant="quiet" className={`treatment-category-option ${activeKey===item.key?'!bg-[#F5EFE6] !text-[#795A37]':''}`}><Link to={item.href} aria-current={activeKey===item.key?'page':undefined} onClick={()=>setMenuOpen(false)}>{item.label}</Link></Button>)}</div>}
  </div>
  <div className="treatment-category-navigation">
  <Button variant="quiet" size="sm" type="button" className="treatment-slider-arrow" aria-label={`Anterior: ${label.toLocaleLowerCase('pt-PT')}`} onClick={()=>scroll(-1)}><ChevronLeft size={21}/></Button>
  <div ref={strip} className="treatment-category-strip" onKeyDown={event=>{
   if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
   const links=Array.from(event.currentTarget.querySelectorAll<HTMLAnchorElement>('a')),index=links.indexOf(document.activeElement as HTMLAnchorElement);
   const next=event.key==='Home'?0:event.key==='End'?links.length-1:Math.max(0,Math.min(links.length-1,index+(event.key==='ArrowRight'?1:-1)));
   event.preventDefault();links[next]?.focus();
  }}>{items.map(item=><Button key={item.key} asChild size="sm" variant={activeKey===item.key?'default':'quiet'} className={`treatment-category-link ${activeKey===item.key?'bg-[#93714B] text-white hover:bg-[#795A37] hover:text-white':'bg-white hover:bg-[#F5EFE6]'}`}><Link to={item.href} aria-current={activeKey===item.key?'page':undefined}>{item.label}</Link></Button>)}</div>
  <Button variant="quiet" size="sm" type="button" className="treatment-slider-arrow" aria-label={`Seguinte: ${label.toLocaleLowerCase('pt-PT')}`} onClick={()=>scroll(1)}><ChevronRight size={21}/></Button>
  </div>
 </nav>;
}
