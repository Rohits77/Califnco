import type { Timestamp } from 'firebase/firestore';

export function formatCurrency(value: number | undefined) {
  return `₹${(value ?? 0).toLocaleString('en-IN')}`;
}

export function formatDate(value?: Timestamp | Date | null) {
  if (!value) return '—';
  const date = value instanceof Date ? value : value.toDate();
  return new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

export function labelCase(value: string) {
  return value.replaceAll('-', ' ').replace(/\b\w/g, (character) => character.toUpperCase());
}
