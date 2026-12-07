import { Text as RNText, type TextProps as RNTextProps } from 'react-native';
import { cn } from '@/lib/cn';

type Variant = 'display' | 'title' | 'heading' | 'body' | 'label' | 'caption';
type Weight = 'regular' | 'medium' | 'semibold' | 'bold';
type Tone = 'default' | 'muted' | 'primary' | 'danger' | 'success' | 'inverse';

const variantClasses: Record<Variant, string> = {
  display: 'text-3xl leading-tight',
  title: 'text-2xl leading-tight',
  heading: 'text-lg leading-snug',
  body: 'text-base leading-normal',
  label: 'text-sm leading-snug',
  caption: 'text-xs leading-snug',
};
const defaultWeight: Record<Variant, Weight> = {
  display: 'bold',
  title: 'bold',
  heading: 'semibold',
  body: 'regular',
  label: 'medium',
  caption: 'regular',
};
const weightClasses: Record<Weight, string> = {
  regular: 'font-sans',
  medium: 'font-inter-medium',
  semibold: 'font-inter-semibold',
  bold: 'font-inter-bold',
};
const toneClasses: Record<Tone, string> = {
  default: 'text-text',
  muted: 'text-text-muted',
  primary: 'text-primary',
  danger: 'text-danger',
  success: 'text-success',
  inverse: 'text-primary-foreground',
};

export interface TextProps extends RNTextProps {
  variant?: Variant;
  weight?: Weight;
  tone?: Tone;
  className?: string;
}

export function Text({ variant = 'body', weight, tone = 'default', className, ...props }: TextProps) {
  return (
    <RNText
      maxFontSizeMultiplier={1.6}
      className={cn(
        variantClasses[variant],
        weightClasses[weight ?? defaultWeight[variant]],
        toneClasses[tone],
        className,
      )}
      {...props}
    />
  );
}
