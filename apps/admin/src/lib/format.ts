const TIME_ZONE = 'Asia/Manila';

const dateFormat = new Intl.DateTimeFormat('en-PH', { dateStyle: 'medium', timeZone: TIME_ZONE });
const dateTimeFormat = new Intl.DateTimeFormat('en-PH', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: TIME_ZONE,
});
const numberFormat = new Intl.NumberFormat('en-PH');

export function formatDate(value: string | null | undefined): string {
  return value ? dateFormat.format(new Date(value)) : '—';
}

export function formatDateTime(value: string | null | undefined): string {
  return value ? dateTimeFormat.format(new Date(value)) : '—';
}

export function formatCount(value: number | null | undefined): string {
  return numberFormat.format(value ?? 0);
}

/** "dink_master" → "@dink_master"; falls back to the display name, then "Unknown user". */
export function userLabel(
  profile: { username?: string | null; display_name?: string | null } | null | undefined,
): string {
  if (!profile) return 'Unknown user';
  if (profile.username) return `@${profile.username}`;
  return profile.display_name || 'Unknown user';
}

/** snake_case enum value → "Sentence case". */
export function humanize(value: string): string {
  const text = value.replace(/_/g, ' ');
  return text.charAt(0).toUpperCase() + text.slice(1);
}
