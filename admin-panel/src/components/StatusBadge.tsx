import { labelCase } from '../lib/format';

export function StatusBadge({ value }: { value: string }) {
  return <span className={`status-badge status-${value.toLowerCase().replaceAll(/[^a-z0-9]+/g, '-')}`}>{labelCase(value)}</span>;
}
