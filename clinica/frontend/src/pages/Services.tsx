import {useMemo} from 'react';
import {Link,useParams,useSearchParams} from 'react-router-dom';
import {ServiceRow} from '@/components/ServiceRow';
import {TreatmentCategorySlider} from '@/components/TreatmentCategorySlider';
import {useCatalog} from '@/lib/catalog';
import {Notice} from '@/components/ui/field';
import {SectionTitle} from '@/components/SectionTitle';
import {Button} from '@/components/ui/button';
import {areaPath,categoryArea,serviceArea,serviceSubcategory,treatmentAreas} from '@/lib/treatment-navigation';
import '@/styles/treatments.css';

export default function Services({categoryOnly=false}:{categoryOnly?:boolean}){
 const {id,area}=useParams(),[params]=useSearchParams();
 const {categories,services,loading,error}=useCatalog();
 const numericCategory=categoryOnly?categories.find(c=>c.id===Number(id)):undefined;
 const selectedArea=treatmentAreas.find(item=>item.key===area)??categoryArea(numericCategory);
 const subcategory=params.get('grupo')??'todos';
 const title=selectedArea?.name??numericCategory?.name??'Serviços e tratamentos';
 const categoryItems=useMemo(()=>[{key:'todos',label:'Todos os tratamentos',href:'/servicos'},...treatmentAreas.map(item=>({key:item.key,label:item.name,href:areaPath(item.key)}))],[]);
 const validSubcategory=['todos','corpo','rosto'].includes(subcategory)?subcategory:'todos';
 const currentPath=selectedArea?areaPath(selectedArea.key):categoryOnly?`/servicos/categoria/${id}`:'/servicos';
 const subItems=useMemo(()=>[{key:'todos',label:'Todos',href:currentPath},{key:'corpo',label:'Tratamentos de corpo',href:currentPath+'?grupo=corpo'},{key:'rosto',label:'Tratamentos de rosto',href:currentPath+'?grupo=rosto'}],[currentPath]);
 const items=services.filter(service=>service.active&&(selectedArea?serviceArea(service,categories)===selectedArea.key:categoryOnly?service.categoryId===Number(id):true)).filter(service=>selectedArea?.key!=='estetica-avancada'||validSubcategory==='todos'||serviceSubcategory(service,categories)===validSubcategory);
 if(!loading&&((area&&!selectedArea)||(categoryOnly&&!numericCategory)))return <section className="treatment-page"><h1 className="treatment-page-title">Categoria não encontrada</h1><Link to="/servicos" className="mt-6 inline-block underline">Ver todos os serviços</Link></section>;
 return <div className="treatment-page">
  <header className="treatment-page-intro">
   {(selectedArea||numericCategory)&&<Button asChild variant="link" size="sm" className="mb-5"><Link to="/servicos">← Todos os serviços</Link></Button>}
   <SectionTitle as="h1" overline="OS NOSSOS TRATAMENTOS">{title}</SectionTitle>
   <p className="treatment-page-description">{numericCategory?.description||'Conheça os tratamentos desta área. Consulte a descrição, a duração e o preço e escolha o cuidado que procura.'}</p>
  </header>
  <TreatmentCategorySlider items={categoryItems} activeKey={selectedArea?.key??'todos'}/>
  {selectedArea?.key==='estetica-avancada'&&<div className="treatment-subcategories"><TreatmentCategorySlider items={subItems} activeKey={validSubcategory} label="Grupos de estética avançada"/></div>}
  <section className="treatment-results" aria-label={`Tratamentos: ${title}`} aria-busy={loading}>
   {error?<Notice>{error}</Notice>:loading?<p role="status" className="py-12 text-center text-neutral-500">A carregar tratamentos…</p>:items.length?<ul className="treatment-grid">{items.map(service=><ServiceRow key={service.id} service={service}/>)}</ul>:<p role="status" className="py-12 text-center text-sm text-neutral-500">Ainda não existem tratamentos publicados nesta seleção.</p>}
  </section>
 </div>;
}
