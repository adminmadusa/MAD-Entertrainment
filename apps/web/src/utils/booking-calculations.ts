import { toDisplayLabel } from '@mad/shared';

/**
 * Formats ticket count to strictly match "X Ticket" / "X Tickets".
 */
export function formatTicketCount(qty: number): string {
  return `${qty} ${qty === 1 ? 'Ticket' : 'Tickets'}`;
}

/**
 * Formats raw/internal slug string to human readable name.
 * e.g. "early_bird" -> "Early Bird", "platinum" -> "Platinum"
 */
export function formatDisplayName(name: string): string {
  if (!name) return '';
  return toDisplayLabel(name);
}

