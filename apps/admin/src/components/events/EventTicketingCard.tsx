import React from 'react';

import { type AdminTier } from '@/lib/api/admin/tier.service';
import { getCountryConfig, resolveEventTicketName, TicketTier } from '@mad/shared';
import type { TicketProfile } from '@mad/types';
import { FormField, Input } from '@mad/ui';

import { EventTicketOverrides, type OnTicketOverrideChange } from './EventTicketOverrides';
import { getTierSelection, type EventTicketOverrideValues, type TicketTierInput } from './event-ticketing-form';

const TICKET_TIER_NAMES = Object.values(TicketTier);

const inputCls =
  'w-full px-4 py-2.5 rounded-xl bg-background border border-border-subtle text-sm text-text-primary placeholder:text-text-secondary focus:outline-none focus:border-accent-purple focus:ring-2 focus:ring-accent-purple/50 transition-colors';


export interface EventTicketingCardProps {
  countryCode?: string;
  ticketingType: 'custom' | 'profile';
  setTicketingType: (val: 'custom' | 'profile') => void;
  tiers: TicketTierInput[];
  onAddTier: () => void;
  onRemoveTier: (idx: number) => void;
  onUpdateTier: <Field extends keyof Omit<TicketTierInput, 'existing'>>(
    idx: number, field: Field, value: TicketTierInput[Field]
  ) => void;
  selectedProfileId: string;
  setSelectedProfileId: (val: string) => void;
  overrides: EventTicketOverrideValues;
  onOverrideChange: OnTicketOverrideChange;
  dbTiers: AdminTier[];
  dbProfiles: TicketProfile[];
  activeProfile: TicketProfile | undefined;
  eventTitle: string;
}

export const EventTicketingCard = React.memo(function EventTicketingCard({
  countryCode,
  ticketingType,
  setTicketingType,
  tiers,
  onAddTier,
  onRemoveTier,
  onUpdateTier,
  selectedProfileId,
  setSelectedProfileId,
  overrides,
  onOverrideChange,
  dbTiers,
  dbProfiles,
  activeProfile,
  eventTitle,
}: EventTicketingCardProps) {
  const currencySymbol = getCountryConfig(countryCode).symbol;

  return (
    <div className="glass rounded-2xl border border-border-subtle p-6 space-y-6">
      <div className="flex items-center justify-between border-b border-white/5 pb-4">
        <h2 className="text-white font-semibold text-base">Ticketing Configuration</h2>
        <div role="tablist" aria-label="Ticketing Type" className="flex bg-white/5 p-1 rounded-xl border border-white/10">
          <button
            type="button"
            role="tab"
            aria-selected={ticketingType === 'custom'}
            onClick={() => setTicketingType('custom')}
            className={`min-h-[44px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              ticketingType === 'custom'
                ? 'bg-accent-purple text-white shadow-md'
                : 'text-text-secondary hover:text-white'
            }`}
          >
            Custom Tiers
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={ticketingType === 'profile'}
            onClick={() => setTicketingType('profile')}
            className={`min-h-[44px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              ticketingType === 'profile'
                ? 'bg-accent-purple text-white shadow-md'
                : 'text-text-secondary hover:text-white'
            }`}
          >
            Ticket Profile
          </button>
        </div>
      </div>

      {ticketingType === 'custom' ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-text-secondary text-sm font-medium">Define custom ticket tiers for this event</span>
            <button
              type="button"
              onClick={onAddTier}
              className="text-accent-purple text-sm font-medium hover:text-accent-purple-light transition-colors min-h-[44px] px-2 py-1 flex items-center"
            >
              + Add Tier
            </button>
          </div>
          {tiers.map((tier, i) => (
            <div key={i} className="p-4 bg-white/3 rounded-xl border border-border-subtle space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-text-secondary text-sm font-medium capitalize">Tier {i + 1}</span>
                {tiers.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onRemoveTier(i)}
                    className="text-error text-xs hover:underline min-h-[44px] px-2 py-1 flex items-center"
                  >
                    Remove
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <FormField label="Tier Name" htmlFor={`tier-name-${i}`}>
                  <select
                    id={`tier-name-${i}`}
                    value={tier.name}
                    onChange={(e) => onUpdateTier(i, 'name', e.target.value)}
                    className={inputCls}
                  >
                    {tier.existing && !(dbTiers.length > 0
                      ? dbTiers.some((option) => option.slug === getTierSelection(tier.existing!))
                      : TICKET_TIER_NAMES.some((option) => option === getTierSelection(tier.existing!))) && (
                      <option value={getTierSelection(tier.existing)}>{tier.existing.name}</option>
                    )}
                    {dbTiers.length > 0
                      ? dbTiers.map((t) => (
                          <option key={t._id} value={t.slug} className="bg-background-card capitalize">
                            {t.name}
                          </option>
                        ))
                      : TICKET_TIER_NAMES.map((n) => (
                          <option key={n} value={n} className="bg-background-card capitalize">
                            {n}
                          </option>
                        ))}
                  </select>
                </FormField>
                <FormField label={`Price (${currencySymbol})`} htmlFor={`tier-price-${i}`}>
                  <Input
                    id={`tier-price-${i}`}
                    type="number"
                    min="0"
                    step="0.01"
                    value={tier.price}
                    onChange={(e) =>
                      onUpdateTier(i, 'price', e.target.value === '' ? '' : Number(e.target.value))
                    }
                    placeholder="0"
                    required
                  />
                </FormField>
                <FormField label="Capacity" htmlFor={`tier-capacity-${i}`} required>
                  <Input
                    id={`tier-capacity-${i}`}
                    type="number"
                    min="1"
                    value={tier.capacity}
                    onChange={(e) =>
                      onUpdateTier(i, 'capacity', e.target.value === '' ? '' : Number(e.target.value))
                    }
                    placeholder="100"
                    required
                  />
                </FormField>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-4">
          <FormField label="Select Ticket Profile" htmlFor="profile-select" required>
            <select
              id="profile-select"
              value={selectedProfileId}
              onChange={(e) => {
                setSelectedProfileId(e.target.value);
              }}
              required={ticketingType === 'profile'}
              className={inputCls}
            >
              <option value="" className="bg-background-card">-- Select a Profile --</option>
              {dbProfiles.map((p) => (
                <option key={p._id} value={p._id} className="bg-background-card">
                  {p.name} ({p.groups?.length || 0} groups)
                </option>
              ))}
            </select>
          </FormField>

          {activeProfile && (
            <div className="space-y-6 pt-4 border-t border-white/5">
              <h3 className="text-white font-bold text-sm">Profile Preview & Event-Specific Overrides</h3>
              {activeProfile.groups?.map((group, gIdx) => (
                <div key={`${group.slug}-${gIdx}`} className="space-y-3 p-4 bg-white/3 rounded-xl border border-white/5">
                  <h4 className="text-accent-purple-light font-bold text-sm">{group.name}</h4>
                  <p className="text-text-secondary text-xs">{group.description}</p>

                  <div className="space-y-3 pt-2">
                    {group.tickets?.map((ticket, tIdx) => {
                      const override = overrides[ticket.tier] || {};
                      return (
                        <div
                          key={`${ticket.tier}-${tIdx}`}
                          className="p-3 bg-background rounded-lg border border-border-subtle flex flex-col md:flex-row md:items-center justify-between gap-4"
                        >
                          <div className="flex-1">
                            <span className="text-sm font-bold text-white block">
                              {resolveEventTicketName(ticket.name, eventTitle || 'Event')}
                            </span>
                            <span className="text-xs text-text-secondary">
                              Tier: <strong className="text-text-secondary">{ticket.tier}</strong> &bull; Price:{' '}
                              <strong className="text-text-secondary">{currencySymbol}{override.price ?? ticket.price}</strong>
                            </span>
                          </div>
                          <EventTicketOverrides
                            ticket={ticket}
                            override={override}
                            onChange={onOverrideChange}
                            currencySymbol={currencySymbol}
                            inputId={`profile-ticket-${gIdx}-${tIdx}`}
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
});

