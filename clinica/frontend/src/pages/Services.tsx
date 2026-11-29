import {useMemo} from 'react';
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
 const categoryItems=useMemo(()=>[{key:'todos',label:'Todos os tratamentos',href:'/servicos'},...treatmentAreas.map(item=>({key:item.key,label:item.name,href:areaPath(item.key)}))],[]);
 const validSubcategory=['todos','corpo','rosto'].includes(subcategory)?subcategory:'todos';
 const currentPath=selectedArea?areaPath(selectedArea.key):categoryOnly?`/servicos/categoria/${id}`:'/servicos';
 const subItems=useMemo(()=>[{key:'todos',label:'Todos',href:currentPath},{key:'corpo',label:'Tratamentos de corpo',href:currentPath+'?grupo=corpo'},{key:'rosto',label:'Tratamentos de rosto',href:currentPath+'?grupo=rosto'}],[currentPath]);
 const items=services.filter(service=>service.active&&(selectedArea?serviceArea(service,categories)===selectedArea.key:categoryOnly?service.categoryId===Number(id):true)).filter(service=>selectedArea?.key!=='estetica-avancada'||validSubcategory==='todos'||serviceSubcategory(service,categories)===validSubcategory).filter(service=>{const text=normalizeSearch([service.name,service.description,treatmentAreas.find(a=>a.key===serviceArea(service,categories))?.name].filter(Boolean).join(' '));return searchTerms.every(term=>text.includes(term));});
 if(!loading&&((area&&!selectedArea)||(categoryOnly&&!numericCategory)))return <section className="treatment-page"><h1 className="treatment-page-title">Categoria não encontrada</h1><Link to="/servicos" className="mt-6 inline-block underline">Ver todos os serviços</Link></section>;
 return <div className="treatment-page">
  <header className="treatment-page-intro">
   <SectionTitle as="h1" showDivider={false} overline="OS NOSSOS TRATAMENTOS">{title}</SectionTitle>
   <p className="treatment-page-description">{numericCategory?.description||(selectedArea?`Conheça os nossos tratamentos de ${selectedArea.name}.`:'Conheça os nossos serviços e encontre o tratamento que procura.')}</p>
  </header>
  <TreatmentCategorySlider items={categoryItems} activeKey={selectedArea?.key??'todos'}/>
  {selectedArea?.key==='estetica-avancada'&&<div className="treatment-subcategories"><TreatmentCategorySlider items={subItems} activeKey={validSubcategory} label="Grupos de estética avançada"/></div>}
  {search&&<div className="treatment-search-summary mt-6 flex flex-wrap items-center justify-between gap-3 text-sm text-[#68615A]"><p role="status">{loading?'A pesquisar…':`${items.length} resultado${items.length===1?'':'s'} para “${search}”`}</p><Link to={currentPath} className="text-[#795A37] underline underline-offset-4">Limpar pesquisa</Link></div>}
  <section className="treatment-results" aria-label={`Tratamentos: ${title}`} aria-busy={loading}>
   {error?<Notice>{error}</Notice>:loading?<p role="status" className="py-12 text-center text-neutral-500">A carregar tratamentos…</p>:items.length?<ul className="treatment-grid">{items.map(service=><ServiceRow key={service.id} service={service}/>)}</ul>:<p role="status" className="py-12 text-center text-sm text-neutral-500">{search?'Não foram encontrados serviços para esta pesquisa.':'Ainda não existem tratamentos publicados nesta seleção.'}</p>}
  </section>
 </div>;
}
