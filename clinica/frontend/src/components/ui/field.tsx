import * as React from 'react';
import { cn } from '@/lib/utils';

const control =
  'h-11 w-full border border-input bg-card px-3 text-base outline-none focus-visible:border-gold-deep focus-visible:ring-1 focus-visible:ring-gold-deep disabled:opacity-50';

export function Input({ className, ...props }: React.ComponentProps<'input'>) {
  return <input className={cn(control, className)} {...props} />;
}

export function Select({ className, ...props }: React.ComponentProps<'select'>) {
  return <select className={cn(control, className)} {...props} />;
}

export function Field({
  label,
  className,
  children,
}: {
  label: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <label className={cn('mb-4 block', className)}>
      <span className="mb-1 block text-sm font-medium">{label}</span>
      {children}
    </label>
  );
}

export function Notice({
  tone = 'error',
  className,
  children,
}: {
  tone?: 'error' | 'ok';
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <p
      role={tone === 'error' ? 'alert' : 'status'}
      className={cn(
        'mb-4 border-l-4 px-4 py-3 text-sm',
        tone === 'error' ? 'border-destructive-border bg-destructive-surface text-destructive' : 'border-ok bg-ok/10 text-ok',
        className,
      )}
    >
      {children}
    </p>
  );
}
