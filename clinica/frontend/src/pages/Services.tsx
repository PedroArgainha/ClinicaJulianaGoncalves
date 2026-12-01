import {useEffect,useMemo,useState,type CSSProperties} from 'react';
import {Loader2} from 'lucide-react';
import type {Service} from '@/lib/api';
import {Link,useParams,useSearchParams} from 'react-router-dom';
import {ServiceRow} from '@/components/ServiceRow';
import {TreatmentCategorySlider} from '@/components/TreatmentCategorySlider';
import {useCatalog} from '@/lib/catalog';
import {Notice} from '@/components/ui/field';
import {SectionTitle} from '@/components/SectionTitle';
import {areaPath,categoryArea,serviceArea,serviceSubcategory,treatmentAreas} from '@/lib/treatment-navigation';
import '@/styles/treatments.css';

export default function Services({categoryOnly=false}:{categoryOnly?:boolean}){
 const {id,area}=useParams(),[params]=useSearchParams();
 const {categories,services,loading,error}=useCatalog();
 const numericCategory=categoryOnly?categories.find(c=>c.id===Number(id)):undefined;
 const selectedArea=treatmentAreas.find(item=>item.key===area)??categoryArea(numericCategory);
 const subcategory=params.get('grupo')??'todos';
 const search=(params.get('pesquisa')??'').trim().slice(0,100);
 const normalizeSearch=(value:string)=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-PT');
 const searchTerms=normalizeSearch(search).split(/\s+/).filter(Boolean);
 const title=selectedArea?.name??numericCategory?.name??'Serviços e tratamentos';
 const categoryItems=useMemo(()=>treatmentAreas.map(item=>({key:item.key,label:item.name,href:areaPath(item.key)})),[]);
 const validSubcategory=['todos','corpo','rosto'].includes(subcategory)?subcategory:'todos';
 const currentPath=selectedArea?areaPath(selectedArea.key):categoryOnly?`/servicos/categoria/${id}`:'/servicos';
 const subItems=useMemo(()=>[{key:'corpo',label:'Corpo',href:currentPath+'?grupo=corpo'},{key:'rosto',label:'Rosto',href:currentPath+'?grupo=rosto'}],[currentPath]);
 const items=services.filter(service=>service.active&&(selectedArea?serviceArea(service,categories)===selectedArea.key:categoryOnly?service.categoryId===Number(id):true)).filter(service=>selectedArea?.key!=='estetica-avancada'||validSubcategory==='todos'||serviceSubcategory(service,categories)===validSubcategory).filter(service=>{const text=normalizeSearch([service.name,service.description,treatmentAreas.find(a=>a.key===serviceArea(service,categories))?.name].filter(Boolean).join(' '));return searchTerms.every(term=>text.includes(term));});
 if(!loading&&((area&&!selectedArea)||(categoryOnly&&!numericCategory)))return <section className="treatment-page"><h1 className="treatment-page-title">Categoria não encontrada</h1><Link to="/servicos" className="mt-6 inline-block underline">Ver todos os serviços</Link></section>;
 return <div className="treatment-page">
  <header className="treatment-page-intro">
   <SectionTitle as="h1" showDivider={false} overline="OS NOSSOS">Serviços e tratamentos</SectionTitle>
   </header>
  <TreatmentCategorySlider items={categoryItems} activeKey={selectedArea?.key??'todos'}/>
  {selectedArea?.key==='estetica-avancada'&&<div className="treatment-subcategories"><TreatmentCategorySlider items={subItems} activeKey={validSubcategory} compact label="Grupos de estética avançada"/></div>}
  {search&&<div className="treatment-search-summary mt-6 flex flex-wrap items-center justify-between gap-3 text-sm text-[#68615A]"><p role="status">{loading?'A pesquisar…':`${items.length} resultado${items.length===1?'':'s'} para “${search}”`}</p><Link to={currentPath} className="text-[#795A37] underline underline-offset-4">Limpar pesquisa</Link></div>}
  <TreatmentResults key={`${area??id??'todos'}:${validSubcategory}:${search}`} items={items} loading={loading} error={error} title={title} searching={!!search}/>

 </div>;
}

/** The minimum pause runs alongside the catalog request; changing filters remounts this view. */
function TreatmentResults({items,loading,error,title,searching}:{items:Service[];loading:boolean;error:string;title:string;searching:boolean}){
 const [pauseComplete,setPauseComplete]=useState(false);
 useEffect(()=>{const timer=window.setTimeout(()=>setPauseComplete(true),200);return()=>window.clearTimeout(timer);},[]);
 const pending=loading||!pauseComplete;
 return <section className="treatment-results" aria-label={`Tratamentos: ${title}`} aria-busy={!error&&pending}>
  {error?<Notice>{error}</Notice>:pending?<div role="status" className="treatment-results-loading"><Loader2 className="animate-spin" size={22} aria-hidden="true"/><span className="sr-only">A carregar tratamentos…</span></div>:items.length?<ul className="treatment-grid treatment-grid-reveal">{items.map((service,index)=><ServiceRow key={service.id} service={service} style={{'--treatment-row-mobile':Math.min(index,8),'--treatment-row-tablet':Math.min(Math.floor(index/2),8),'--treatment-row-desktop':Math.min(Math.floor(index/3),8)} as CSSProperties}/>)}</ul>:<p role="status" className="py-12 text-center text-sm text-neutral-500">{searching?'Não foram encontrados serviços para esta pesquisa.':'Ainda não existem tratamentos publicados nesta seleção.'}</p>}
 </section>;
}
