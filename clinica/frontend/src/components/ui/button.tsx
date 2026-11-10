import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

// Botões retos, a preto; o dourado aparece ao passar o rato (texto preto sobre dourado tem bom contraste).
const buttonVariants = cva(
  'inline-flex items-center justify-center whitespace-nowrap font-medium tracking-wide cursor-pointer transition-colors disabled:pointer-events-none disabled:opacity-45',
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground hover:bg-gold hover:text-primary',
        outline: 'border border-primary text-foreground hover:bg-primary hover:text-primary-foreground',
        quiet: 'border border-border text-muted-foreground hover:border-primary hover:text-foreground',
        destructive: 'bg-destructive text-white hover:opacity-90',
        link: 'underline underline-offset-4 decoration-1 hover:text-gold-deep',
      },
      size: {
        default: 'h-11 px-6 text-sm',
        sm: 'h-9 px-4 text-sm',
        lg: 'h-12 px-8 text-base',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
);

export interface ButtonProps extends React.ComponentProps<'button'>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

function Button({ className, variant, size, asChild = false, ...props }: ButtonProps) {
  const Comp = asChild ? Slot : 'button';
  return <Comp className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}

export { Button, buttonVariants };
