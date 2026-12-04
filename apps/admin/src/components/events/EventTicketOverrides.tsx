import { FormField, Input } from '@mad/ui';
import type { TicketConfig, TicketOverride } from '@mad/types';

type OverrideValues = Omit<TicketOverride, 'tier'>;
export type OnTicketOverrideChange = <Field extends keyof OverrideValues>(
  tier: string, field: Field, value: OverrideValues[Field]
) => void;

const numericFields = [
  { key: 'price', label: 'Price', min: 0, step: 0.01 },
  { key: 'totalCapacity', label: 'Capacity', min: 1, step: 1 },
  { key: 'minPerBooking', label: 'Minimum per booking', min: 1, step: 1 },
  { key: 'maxPerBooking', label: 'Maximum per booking', min: 1, step: 1 },
] as const;

export function EventTicketOverrides({
  ticket, override, onChange, currencySymbol, inputId,
}: {
  ticket: TicketConfig;
  override: OverrideValues;
  onChange: OnTicketOverrideChange;
  currencySymbol: string;
  inputId: string;
}) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {numericFields.map(({ key, label, min, step }) => (
        <FormField
          key={key}
          label={key === 'price' ? `Price (${currencySymbol})` : label}
          htmlFor={`${inputId}-${key}`}
        >
          <Input
            id={`${inputId}-${key}`}
            type="number"
            min={min}
            step={step}
            value={override[key] ?? ''}
            placeholder={ticket[key] === undefined ? undefined : `${ticket[key]} (default)`}
            onChange={(e) => onChange(ticket.tier, key, e.target.value === '' ? undefined : Number(e.target.value))}
          />
        </FormField>
      ))}
      <FormField label="Visibility" htmlFor={`${inputId}-visibility`}>
        <select
          id={`${inputId}-visibility`}
          value={override.isActive === undefined ? '' : String(override.isActive)}
          onChange={(e) => onChange(ticket.tier, 'isActive', e.target.value === '' ? undefined : e.target.value === 'true')}
          className="min-h-11 w-full rounded-xl border border-border-subtle bg-background px-3 text-sm text-text-primary"
        >
          <option value="">Profile default ({ticket.isActive !== false ? 'Visible' : 'Hidden'})</option>
          <option value="true">Visible</option>
          <option value="false">Hidden</option>
        </select>
      </FormField>
    </div>
  );
}
