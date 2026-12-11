import { Text as RNText, type TextProps as RNTextProps } from 'react-native';
import { cn } from '@/lib/cn';

type Variant = 'display' | 'title' | 'section' | 'heading' | 'body' | 'label' | 'caption';
type Weight = 'regular' | 'medium' | 'semibold' | 'bold';
type Tone = 'default' | 'muted' | 'primary' | 'danger' | 'success' | 'inverse';

const variantClasses: Record<Variant, string> = {
  display: 'text-3xl leading-tight',
  title: 'text-2xl leading-tight',
  section: 'text-xl leading-tight',
  heading: 'text-lg leading-snug',
  body: 'text-base leading-normal',
  label: 'text-sm leading-snug',
  caption: 'text-xs leading-snug',
};
const defaultWeight: Record<Variant, Weight> = {
  display: 'bold',
  title: 'bold',
  section: 'bold',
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

/**
 * Matches a text *colour* utility (text-primary-foreground, text-white,
 * text-danger/80, ...) but not size/alignment ones (text-sm, text-center).
 */
const TEXT_COLOR_CLASS =
  /(?:^|\s)text-(?:background|surface|surface-muted|text|text-muted|border|primary|primary-foreground|accent|accent-foreground|danger|success|warning|info|white|black|transparent)(?:\/\d+)?(?=\s|$)/;

export interface TextProps extends RNTextProps {
  variant?: Variant;
  weight?: Weight;
  tone?: Tone;
  className?: string;
}

/**
 * `cn` only joins strings, so two colour classes would be decided by CSS
 * order, not by which came last. A colour in `className` replaces the tone.
 */
export function textClassName(variant: Variant, weight: Weight | undefined, tone: Tone, className?: string): string {
  const colorOverride = className ? TEXT_COLOR_CLASS.test(className) : false;
  return cn(
    variantClasses[variant],
    weightClasses[weight ?? defaultWeight[variant]],
    !colorOverride && toneClasses[tone],
    className,
  );
}

/** Section titles are announced as headings, so screen-reader users can jump between them. */
const HEADING_VARIANTS = new Set<Variant>(['title', 'section', 'heading']);

export function Text({ variant = 'body', weight, tone = 'default', className, ...props }: TextProps) {
  return (
    <RNText
      maxFontSizeMultiplier={1.6}
      accessibilityRole={HEADING_VARIANTS.has(variant) ? 'header' : undefined}
      className={textClassName(variant, weight, tone, className)}
      {...props}
    />
  );
}
