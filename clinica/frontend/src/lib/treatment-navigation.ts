import type {Category,Service} from './api';

export const treatmentAreas = [
 {key:'medicina-tradicional-chinesa',name:'Medicina Tradicional Chinesa',aliases:['Medicina Tradicional Chinesa','Medicina Tradicional Chinesa e Terapias']},
 {key:'estetica-avancada',name:'Estética Avançada',aliases:['Estética Avançada','Tratamentos Corporais','Tratamentos Corpo / Rosto']},
 {key:'depilacao-laser',name:'Depilação a laser',aliases:['Depilação a laser','Depilação laser']},
 {key:'bronzeamento-natural',name:'Bronzeamento Natural',aliases:['Bronzeamento Natural','Bronzeado Natural']},
 {key:'terapias-integrativas',name:'Terapias Integrativas',aliases:['Terapias Integrativas','Terapias Energéticas']},
 {key:'spa',name:'Spa',aliases:['Spa','SPA e Rituais','Rituais Estéticos']},
] as const;
export type TreatmentAreaKey=typeof treatmentAreas[number]['key'];
/** Imagens fixas das áreas (homepage e menu). As fotos novas são do StockSnap, com licença CC0. */
export const areaImages:Record<TreatmentAreaKey,string>={
 'medicina-tradicional-chinesa':'/images/categorias/medicinatradicionalchinesa.webp',
 'estetica-avancada':'/images/categorias/esteticaavancada.webp',
 'depilacao-laser':'/images/categorias/depilacaolaser.jpg',
 'bronzeamento-natural':'/images/categorias/bronzeamentonatural.jpg',
 'terapias-integrativas':'/images/categorias/terapiasintegrativas.jpg',
 'spa':'/images/categorias/spa.jpg',
};
export const normalizeCategory=(value:string)=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-PT').replace(/[^a-z0-9]/g,'');
export const areaPath=(key:string)=>`/servicos/area/${key}`;
export function categoryArea(category?:Category){return category?treatmentAreas.find(area=>area.aliases.some(alias=>normalizeCategory(alias)===normalizeCategory(category.name))):undefined;}
/** Compatibilidade de leitura com o catálogo antigo. A seleção explícita no backoffice prevalece. */
export function serviceArea(service:Service,categories:Category[]):TreatmentAreaKey|undefined{
 if(treatmentAreas.some(area=>area.key===service.navigationCategory))return service.navigationCategory as TreatmentAreaKey;
 const name=normalizeCategory(service.name);
 if(name.startsWith('depilacao'))return 'depilacao-laser';
 if(name.startsWith('bronzeado')||name.startsWith('bronzeamento'))return 'bronzeamento-natural';
 if(['reiki','kinesiologiapsicoemocional','metodorenascer'].includes(name))return 'terapias-integrativas';
 return categoryArea(categories.find(category=>category.id===service.categoryId))?.key;
}
export function serviceSubcategory(service:Service,categories:Category[]):string|null{
 if(service.subcategory)return service.subcategory;
 const name=normalizeCategory(categories.find(c=>c.id===service.categoryId)?.name??'');
 return ['tratamentoscorporais','tratamentoscorporosto'].includes(name)?'corpo':null;
}
export const canBookService=(service:Service)=>service.active&&!service.requiresContact&&service.durationMinutes>=15&&service.durationMinutes<=480&&(service.bookable??(service.staffIds?.length??0)>0);
