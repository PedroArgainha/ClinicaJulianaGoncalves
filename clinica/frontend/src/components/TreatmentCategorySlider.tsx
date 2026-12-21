import {useEffect,useRef,useState,type KeyboardEvent} from 'react';
import {Link,useLocation} from 'react-router-dom';
import {Check,ChevronDown} from 'lucide-react';
import {Dialog,DialogContent,DialogDescription,DialogHeader,DialogTitle,DialogTrigger} from '@/components/ui/dialog';
export type TreatmentNavigationItem={key:string;label:string;href:string};

/** Fixed links on larger screens; a touch-friendly bottom sheet on mobile. */
export function TreatmentCategorySlider({items,activeKey,label='Categorias de tratamentos',compact=false}:{items:TreatmentNavigationItem[];activeKey:string;label?:string;compact?:boolean}){
 const [open,setOpen]=useState(false);
 const sheet=useRef<HTMLDivElement>(null);
 const location=useLocation();
 const active=items.find(item=>item.key===activeKey);
 useEffect(()=>setOpen(false),[location.pathname,location.search]);
 useEffect(()=>{
  const media=window.matchMedia('(min-width: 768px)');
  const close=()=>{if(media.matches)setOpen(false);};
  media.addEventListener('change',close);return()=>media.removeEventListener('change',close);
 },[]);
 function navigateKeys(event:KeyboardEvent<HTMLElement>){
  if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(event.key))return;
  const links=Array.from(event.currentTarget.querySelectorAll<HTMLAnchorElement>('a'));
  const current=links.indexOf(document.activeElement as HTMLAnchorElement);
  const next=event.key==='Home'?0:event.key==='End'?links.length-1:Math.max(0,Math.min(links.length-1,current+(['ArrowRight','ArrowDown'].includes(event.key)?1:-1)));
  event.preventDefault();links[next]?.focus({preventScroll:true});links[next]?.scrollIntoView({block:'nearest',inline:'nearest'});
 }
 return <nav className={`treatment-category-band${compact?' treatment-category-groups':''}`} aria-label={label}>
  <div className="treatment-category-navigation" onKeyDown={navigateKeys}>
   {items.map(item=><Link key={item.key} className="treatment-category-link" to={item.href} aria-current={activeKey===item.key?'page':undefined}>{item.label}</Link>)}
  </div>
  {!compact&&<div className="treatment-category-picker">
   <Dialog open={open} onOpenChange={setOpen}>
    <DialogTrigger asChild><button type="button" className="treatment-category-picker-button" aria-label={active?`Escolher categoria. Atual: ${active.label}`:'Escolher categoria'}><span>{active?.label??'Escolher categoria'}</span><ChevronDown size={18} aria-hidden="true"/></button></DialogTrigger>
    <DialogContent ref={sheet} placement="bottom" className="treatment-category-sheet" onOpenAutoFocus={event=>{event.preventDefault();(sheet.current?.querySelector<HTMLAnchorElement>('[aria-current="page"]')??sheet.current?.querySelector<HTMLAnchorElement>('a'))?.focus({preventScroll:true});}}>
     <DialogHeader><DialogTitle className="font-sans text-lg font-semibold not-italic text-[#65594E]">Escolher categoria</DialogTitle><DialogDescription className="sr-only">Escolha uma das categorias para consultar os seus tratamentos.</DialogDescription></DialogHeader>
     <div className="treatment-category-sheet-options" onKeyDown={navigateKeys}>
      {items.map(item=><Link key={item.key} className="treatment-category-sheet-link" to={item.href} aria-current={activeKey===item.key?'page':undefined} onClick={()=>setOpen(false)}><span>{item.label}</span>{activeKey===item.key&&<Check size={18} aria-hidden="true"/>}</Link>)}
     </div>
    </DialogContent>
   </Dialog>
  </div>}
 </nav>;
}
