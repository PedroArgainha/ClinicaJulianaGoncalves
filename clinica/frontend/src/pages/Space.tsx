import { Photo } from '@/components/Photo';
import { SectionTitle } from '@/components/SectionTitle';
import { site } from '@/lib/site';
import { Link } from 'react-router-dom';
export default function Space() {
  return <div className="mx-auto max-w-6xl px-6 py-16 md:py-24">
    <SectionTitle overline="AMBIENTE E BEM-ESTAR">O nosso espaço</SectionTitle>
    <p className="mx-auto mb-12 max-w-2xl text-center font-light leading-7 text-muted-foreground">Um espaço dedicado ao cuidado, ao equilíbrio e ao bem-estar, em Ponte, Guimarães.</p>
    <div className="grid gap-4 md:grid-cols-12">{site.images.space.map((img,i)=><div key={img.src} className={`overflow-hidden bg-card ${i===0?'md:col-span-7':'md:col-span-5'} ${i===0?'aspect-[4/3]':'aspect-square'}`}><Photo className="h-full w-full" src={img.src} alt={img.label} label={img.label}/></div>)}</div>
    <div className="mt-12 text-center"><Link to="/reservar" className="inline-block border-b border-primary pb-2 text-sm tracking-wider">FAZER UMA MARCAÇÃO →</Link></div>
  </div>;
}
