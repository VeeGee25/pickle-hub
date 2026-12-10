'use client';

import { useActionState, useId, useState, type ReactNode } from 'react';
import type { ActionState } from '@/app/(dashboard)/action-state';

type Action = (prev: ActionState, formData: FormData) => Promise<ActionState>;
type Tone = 'primary' | 'danger' | 'neutral';

const buttonTone: Record<Tone, string> = {
  primary: 'bg-primary text-white hover:bg-primary/90',
  danger: 'bg-danger text-white hover:bg-danger/90',
  neutral: 'border border-border bg-surface text-foreground hover:bg-background',
};

export function Button({
  tone = 'neutral',
  className = '',
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { tone?: Tone }) {
  return (
    <button
      {...props}
      className={`inline-flex items-center justify-center rounded-md px-3 py-1.5 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${buttonTone[tone]} ${className}`}
    />
  );
}

export function StatusMessage({ state }: { state: ActionState }) {
  if (!state) return null;
  return (
    <p role={state.ok ? 'status' : 'alert'} className={`text-sm ${state.ok ? 'text-primary' : 'text-danger'}`}>
      {state.message}
    </p>
  );
}

/**
 * A single admin action behind a confirm step. With `reasonLabel`, the confirm
 * step asks for a reason/note, which the server action validates and stores in
 * the audit log.
 */
export function ActionForm({
  action,
  fields,
  label,
  confirmLabel,
  reasonLabel,
  reasonPlaceholder,
  description,
  tone = 'neutral',
}: {
  action: Action;
  fields: Record<string, string>;
  label: string;
  confirmLabel?: string;
  reasonLabel?: string;
  reasonPlaceholder?: string;
  description?: ReactNode;
  tone?: Tone;
}) {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(async (prev: ActionState, formData: FormData) => {
    const result = await action(prev, formData);
    if (result?.ok) setOpen(false);
    return result;
  }, null);
  const reasonId = useId();

  if (!open) {
    return (
      <div className="flex flex-col items-start gap-1">
        <Button type="button" tone={tone} onClick={() => setOpen(true)}>
          {label}
        </Button>
        <StatusMessage state={state} />
      </div>
    );
  }

  return (
    <form
      action={formAction}
      className="flex w-full max-w-md flex-col gap-2 rounded-md border border-border bg-background p-3"
    >
      {Object.entries(fields).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      {description ? <div className="text-sm text-muted">{description}</div> : null}
      {reasonLabel ? (
        <>
          <label htmlFor={reasonId} className="text-sm font-medium">
            {reasonLabel}
          </label>
          <textarea
            id={reasonId}
            name="reason"
            required
            maxLength={500}
            rows={3}
            placeholder={reasonPlaceholder}
            className="rounded-md border border-border bg-surface px-2 py-1.5 text-sm"
          />
        </>
      ) : null}
      <div className="flex gap-2">
        <Button type="submit" tone={tone === 'neutral' ? 'primary' : tone} disabled={pending}>
          {pending ? 'Working…' : (confirmLabel ?? `Confirm: ${label.toLowerCase()}`)}
        </Button>
        <Button type="button" onClick={() => setOpen(false)} disabled={pending}>
          Cancel
        </Button>
      </div>
      <StatusMessage state={state} />
    </form>
  );
}

/** A full form (catalog editors) posting to a server action, with its result shown below. */
export function StateForm({
  action,
  children,
  submitLabel,
  className = '',
}: {
  action: Action;
  children: ReactNode;
  submitLabel: string;
  className?: string;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  return (
    <form action={formAction} className={`flex flex-col gap-3 ${className}`}>
      {children}
      <div className="flex items-center gap-3">
        <Button type="submit" tone="primary" disabled={pending}>
          {pending ? 'Saving…' : submitLabel}
        </Button>
        <StatusMessage state={state} />
      </div>
    </form>
  );
}
