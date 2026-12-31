import { useId, useLayoutEffect, useRef, useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function TreatmentDescription({ description, name }: { description: string; name: string }) {
  const id = useId();
  const descriptionRef = useRef<HTMLParagraphElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [canExpand, setCanExpand] = useState(false);

  useLayoutEffect(() => {
    const element = descriptionRef.current;
    if (!element) return;
    let active = true;
    const measure = () => {
      if (!active) return;
      // O número de linhas visíveis muda com a largura do ecrã; lê-se do CSS.
      const style = getComputedStyle(element);
      const lines = parseInt(style.webkitLineClamp, 10) || 2;
      setCanExpand(element.scrollHeight > parseFloat(style.lineHeight) * lines + 1);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    measure();
    void document.fonts.ready.then(measure);
    return () => {
      active = false;
      observer.disconnect();
    };
  }, [description]);

  return (
    <div className="treatment-card-details">
      <p ref={descriptionRef} id={id} className="treatment-card-description" data-expanded={expanded}>{description}</p>
      {canExpand && (
        <Button type="button" variant="link" size="sm" className="treatment-description-toggle"
          aria-expanded={expanded} aria-controls={id} aria-label={`${expanded ? 'Recolher' : 'Expandir'} descrição de ${name}`}
          onClick={() => setExpanded(value => !value)}>
          {expanded ? <Minus size={15} aria-hidden="true" /> : <Plus size={15} aria-hidden="true" />}
        </Button>
      )}
    </div>
  );
}
