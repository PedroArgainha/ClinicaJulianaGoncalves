import {useEffect,useRef,useState,type FormEvent} from 'react';
import {Link,useLocation,useNavigate} from 'react-router-dom';
import {Search,X} from 'lucide-react';
import {Photo} from '@/components/Photo';
import {useCatalog} from '@/lib/catalog';
import {serviceArea,treatmentAreas} from '@/lib/treatment-navigation';

const normalize=(value:string)=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-PT');
export function HeaderSearch(){
 const [open,setOpen]=useState(false),[query,setQuery]=useState('');
 const root=useRef<HTMLDivElement>(null),input=useRef<HTMLInputElement>(null),trigger=useRef<HTMLButtonElement>(null);
 const {services,categories,loading,error}=useCatalog();
 const location=useLocation(),navigate=useNavigate();
 const terms=normalize(query.trim()).split(/\s+/).filter(Boolean);
 const results=terms.length?services.filter(service=>service.active&&terms.every(term=>normalize([service.name,service.description,treatmentAreas.find(area=>area.key===serviceArea(service,categories))?.name].filter(Boolean).join(' ')).includes(term))):[];
 useEffect(()=>{setOpen(false);},[location.pathname,location.search]);
 useEffect(()=>{
  if(!open)return;
  if(window.matchMedia('(max-width: 1279px)').matches)input.current?.focus();
  const outside=(event:PointerEvent)=>{if(!root.current?.contains(event.target as Node))setOpen(false);};
  const escape=(event:KeyboardEvent)=>{if(event.key==='Escape'){setOpen(false);(document.activeElement as HTMLElement)?.blur();if(window.matchMedia('(max-width: 1279px)').matches)trigger.current?.focus();}};
  document.addEventListener('pointerdown',outside);document.addEventListener('keydown',escape);
  return()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',escape);};
 },[open]);
 function submit(event:FormEvent){event.preventDefault();if(!query.trim())return;setOpen(false);navigate(`/servicos?pesquisa=${encodeURIComponent(query.trim())}`);}
 const field=(mobile:boolean)=><form role="search" aria-label={mobile?'Pesquisa de serviços no telemóvel':'Pesquisa de serviços'} onSubmit={submit} className={mobile?'mb-6 flex items-center gap-3 xl:hidden':'hidden items-center gap-2 xl:flex'}>
  <Search size={16} strokeWidth={1.5} className="shrink-0 text-[#795A37]" aria-hidden="true"/>
  <input ref={mobile?input:undefined} type="search" aria-label="Pesquisar serviços e tratamentos" aria-expanded={open} aria-controls="header-search-results" autoComplete="off" maxLength={100} value={query} onKeyDown={event=>{if(event.key==='Escape'){event.preventDefault();event.stopPropagation();setOpen(false);event.currentTarget.blur();if(mobile)trigger.current?.focus();}}} onFocus={()=>setOpen(true)} onChange={event=>{setQuery(event.target.value);setOpen(true);}} placeholder="Pesquisar…" className={mobile?'h-11 min-w-0 flex-1 border-b border-[#D9C9B7] bg-transparent text-base text-[#795A37] outline-none focus:border-[#93714B]':'h-10 w-28 border-0 bg-transparent text-sm font-light text-[#795A37] outline-none placeholder:text-[#88776A] focus-visible:shadow-[0_1px_0_#93714B]'}/>
  {mobile&&<button type="button" aria-label="Fechar pesquisa" onClick={()=>{setOpen(false);trigger.current?.focus();}} className="flex h-10 w-10 items-center justify-center text-[#795A37]"><X size={20}/></button>}
 </form>;
 return <div ref={root} onBlur={event=>{if(!event.currentTarget.contains(event.relatedTarget))setOpen(false);}}>
  {field(false)}
  <button ref={trigger} type="button" aria-label="Pesquisar serviços" aria-expanded={open} aria-controls="header-search-results" onClick={()=>setOpen(value=>!value)} className="inline-flex h-10 w-10 items-center justify-center text-[#795A37] hover:text-[#93714B] xl:hidden"><Search size={20} strokeWidth={1.5}/></button>
  {open&&<div id="header-search-results" className="absolute inset-x-0 top-full max-h-[min(70svh,480px)] overflow-y-auto border-y border-[#E6D9CA] bg-[#F7F3EE] px-5 py-6 shadow-sm sm:px-8 lg:px-10">
   {field(true)}
   {loading?<p role="status" className="text-sm text-[#88776A]">A carregar serviços…</p>:error?<p role="alert" className="text-sm text-[#88776A]">Não foi possível carregar os serviços. Tente novamente mais tarde.</p>:!terms.length?<p className="text-sm text-[#88776A]">Escreva o nome do serviço que procura.</p>:<>
    <p role="status" className="sr-only">{results.length} resultados encontrados.</p>
    {results.length?<ul className="grid grid-cols-2 gap-x-6 gap-y-7 sm:grid-cols-3 md:grid-cols-4 lg:flex lg:flex-wrap lg:gap-x-10">
     {results.slice(0,8).map(service=><li key={service.id} className="min-w-0 lg:w-40"><Link to={`/servicos?pesquisa=${encodeURIComponent(service.name)}`} onClick={()=>setOpen(false)} className="group flex flex-col items-center text-center focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#93714B]"><div className="h-28 w-28 overflow-hidden border-2 border-white shadow-sm sm:h-32 sm:w-32"><Photo src={service.imageUrl} alt={service.name} label={service.name} className="h-full w-full transition-transform duration-200 group-hover:scale-105 motion-reduce:transition-none"/></div><span className="mt-3 text-xs font-normal leading-relaxed tracking-wider text-[#795A37]">{service.name}</span></Link></li>)}
    </ul>:<p className="text-sm text-[#88776A]">Não foram encontrados serviços para esta pesquisa.</p>}
    {results.length>8&&<Link to={`/servicos?pesquisa=${encodeURIComponent(query.trim())}`} onClick={()=>setOpen(false)} className="mt-6 inline-block text-sm text-[#795A37] underline underline-offset-4">Ver todos os {results.length} resultados</Link>}
   </>}
  </div>}
 </div>;
}
    