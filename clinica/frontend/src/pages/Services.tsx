import { Link, useParams } from 'react-router-dom';
import { Photo } from '@/components/Photo';
import { ServiceRow } from '@/components/ServiceRow';
import { useCatalog } from '@/lib/catalog';
import { SectionTitle } from '@/components/SectionTitle';
import { Notice } from '@/components/ui/field';

export default function Services({ categoryOnly = false }: { categoryOnly?: boolean }) {
  const { id } = useParams();
  const { categories, services, loading, error } = useCatalog();
  const selected = categories.find(c => c.id === Number(id));
  if (categoryOnly && !loading && !selected) return <section className="mx-auto max-w-5xl px-6 py-20"><h1 className="font-serif text-4xl">Categoria não encontrada</h1><Link to="/servicos" className="mt-6 inline-block underline">Ver todos os serviços</Link></section>;
  const groups = categoryOnly ? (selected ? [selected] : []) : categories;
  return <div className="mx-auto max-w-6xl px-6 py-14 md:py-20">
    <div className="mb-12"><SectionTitle overline="CENTRO CLÍNICO">{selected?.name ?? 'Serviços e tratamentos'}</SectionTitle>
      <p className="mx-auto max-w-2xl text-center font-light leading-7 text-muted-foreground">Conheça as nossas opções de cuidado. Consulte o tempo previsto, a descrição e o preço antes de reservar.</p>
    </div>
    {error && <Notice>{error}</Notice>}
    {loading && <p role="status">A carregar tratamentos…</p>}
    {!categoryOnly && <div className="mb-16 grid gap-4 sm:grid-cols-3">{categories.map(c => <Link className="group relative block aspect-[3/2] overflow-hidden" key={c.id} to={`/servicos/categoria/${c.id}`}><Photo src={c.imageUrl} label={c.name} alt={c.name} className="h-full w-full transition-transform group-hover:scale-105"/><span className="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent"/><span className="absolute bottom-4 left-5 right-4 font-serif text-xl italic text-white">{c.name} →</span></Link>)}</div>}
    {groups.map(category => <section key={category.id} className="mb-16" aria-labelledby={`categoria-${category.id}`}>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-gold pb-5"><div><h2 id={`categoria-${category.id}`} className="font-serif text-3xl italic">{category.name}</h2>{category.description && <p className="mt-2 max-w-2xl text-sm font-light text-muted-foreground">{category.description}</p>}</div>{!categoryOnly && <Link className="text-sm underline underline-offset-4" to={`/servicos/categoria/${category.id}`}>Ver categoria →</Link>}</div>
      {services.filter(s => s.categoryId === category.id).length ? <ul className="divide-y divide-border">{services.filter(s => s.categoryId === category.id).map(service => <ServiceRow key={service.id} service={service}/>)}</ul> : <p className="py-6 text-muted-foreground">Ainda não existem serviços publicados nesta categoria.</p>}
    </section>)}
    {categoryOnly && <Link className="underline underline-offset-4" to="/servicos">← Todas as categorias</Link>}
  </div>;
}
