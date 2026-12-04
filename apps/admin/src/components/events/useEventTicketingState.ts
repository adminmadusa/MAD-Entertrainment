import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import type { TicketOverride } from '@mad/types';

import type { AdminEvent } from '@/lib/api/admin/event.service';
import { adminGetTicketProfiles } from '@/lib/api/admin/ticket-profile.service';
import { adminGetTiers } from '@/lib/api/admin/tier.service';

import {
  defaultTier,
  getInitialTicketOverrides,
  getInitialTiers,
  type EventTicketOverrideValues,
  type TicketTierInput,
} from './event-ticketing-form';

export function useEventTicketingState(initialValues?: Partial<AdminEvent>) {
  const [tiers, setTiers] = useState<TicketTierInput[]>([defaultTier()]);
  const [ticketingType, setTicketingType] = useState<'custom' | 'profile'>('custom');
  const [selectedProfileId, setSelectedProfileId] = useState('');
  const [overrides, setOverrides] = useState<EventTicketOverrideValues>({});
  const { data: dbTiers = [] } = useQuery({ queryKey: ['adminTiers'], queryFn: adminGetTiers });
  const { data: dbProfiles = [] } = useQuery({ queryKey: ['adminTicketProfiles'], queryFn: adminGetTicketProfiles });

  useEffect(() => {
    if (initialValues) {
      setTicketingType(initialValues.ticketProfileId ? 'profile' : 'custom');
      setSelectedProfileId(initialValues.ticketProfileId ?? '');
      setOverrides(getInitialTicketOverrides(initialValues));
      setTiers(getInitialTiers(initialValues));
    }
  }, [initialValues]);

  const handleProfileChange = (id: string) => {
    setSelectedProfileId(id);
    setOverrides(id === initialValues?.ticketProfileId ? getInitialTicketOverrides(initialValues) : {});
  };

  const handleOverrideChange = <Field extends keyof Omit<TicketOverride, 'tier'>>(
    tier: string,
    field: Field,
    value: TicketOverride[Field]
  ) => {
    setOverrides((prev) => ({
      ...prev,
      [tier]: { ...(prev[tier] || {}), [field]: value },
    }));
  };

  const addTier = () => setTiers((prev) => [...prev, defaultTier()]);
  const removeTier = (i: number) => setTiers((prev) => prev.filter((_, idx) => idx !== i));
  const updateTier = <Field extends keyof Omit<TicketTierInput, 'existing'>>(
    i: number, field: Field, value: TicketTierInput[Field]
  ) => setTiers((prev) => prev.map((tier, idx) => idx === i ? { ...tier, [field]: value } : tier));

  return {
    tiers,
    addTier,
    removeTier,
    updateTier,
    ticketingType,
    setTicketingType,
    selectedProfileId,
    setSelectedProfileId: handleProfileChange,
    overrides,
    handleOverrideChange,
    dbTiers,
    dbProfiles,
    activeProfile: dbProfiles.find((profile) => profile._id === selectedProfileId),
  };
}
