import type { AdminEvent, AdminEventWritePayload, CloudinaryImage } from '@/lib/api/admin/event.service';
import { BookingMode, EventStatus, getCountryConfig } from '@mad/shared';
import { eventPricingSchema, eventTicketOverrideSchema, eventTicketTierSchema } from '@mad/validations';

import {
  buildTicketTier,
  getInitialTicketOverrides,
  getInitialTiers,
  getTicketOverrides,
  hasCustomTicketChanges,
  hasProfileTicketChanges,
  type EventTicketOverrideValues,
  type TicketTierInput,
} from './event-ticketing-form';

type EventPricingState = Partial<Pick<BuildEventPayloadParams, 'countryCode' | 'taxPercentage' | 'convenienceFee'>>;

export interface EventFormValidationState extends EventPricingState {
  title: string;
  description: string;
  venue: string;
  startDate: string;
  endDate?: string;
  bookingStartDate?: string;
  bookingEndDate?: string;
  ticketingType: 'custom' | 'profile';
  selectedProfileId: string;
  tiers: TicketTierInput[];
  overrides: EventTicketOverrideValues;
  initialValues?: Partial<AdminEvent>;
  bannerImage: CloudinaryImage | null;
}

function getPricingInput(state: EventPricingState, initial?: Partial<AdminEvent>) {
  const { taxPercentage, countryCode, convenienceFee } = state;
  const useDefaultTax = !initial || initial.taxPercentage != null;
  const defaultTax = useDefaultTax ? getCountryConfig(countryCode).defaultTax : undefined;
  const tax = taxPercentage === '' ? defaultTax : taxPercentage ?? defaultTax;
  const fee = convenienceFee === '' ? null : convenienceFee;
  return {
    taxPercentage: tax === initial?.taxPercentage ? undefined : tax,
    convenienceFee: fee === (initial?.convenienceFee ?? null) ? undefined : fee,
  };
}

function validateDateOrder(state: EventFormValidationState): string | undefined {
  if (!state.startDate) return 'Start date is required.';
  const start = new Date(state.startDate).getTime();
  const end = state.endDate ? new Date(state.endDate).getTime() : null;
  const bookStart = state.bookingStartDate ? new Date(state.bookingStartDate).getTime() : null;
  const bookEnd = state.bookingEndDate ? new Date(state.bookingEndDate).getTime() : null;

  if (end && end <= start) return 'Event end date must be after event start date.';
  if (bookStart && bookEnd && bookEnd <= bookStart) return 'Booking close date must be after booking open date.';
  if (bookStart && bookStart >= start) return 'Booking open date must be before event start date.';
  if (bookEnd && bookEnd > start) return 'Booking close date must be before or equal to event start date.';
  return undefined;
}

export function validateEventFormStep(
  step: number,
  state: EventFormValidationState
): { valid: boolean; error?: string } {
  if (step === 0) {
    if (!state.title.trim() || !state.description.trim()) {
      return { valid: false, error: 'Title and description are required.' };
    }
    if (!state.venue.trim()) {
      return { valid: false, error: 'Venue name is required.' };
    }
    const pricing = eventPricingSchema.safeParse(getPricingInput(state, state.initialValues));
    if (!pricing.success) {
      const issue = pricing.error.issues[0];
      const field = issue.path[0] === 'taxPercentage' ? 'Tax rate' : 'Convenience fee';
      return { valid: false, error: `${field}. ${issue.message}` };
    }
  } else if (step === 1) {
    const error = validateDateOrder(state);
    if (error) return { valid: false, error };
  } else if (step === 2) {
    if (state.ticketingType === 'profile' && !state.selectedProfileId) {
      return { valid: false, error: 'Please select a ticket profile.' };
    }
    if (state.ticketingType === 'profile' && hasProfileTicketChanges(state)) {
      for (const override of getTicketOverrides(state.overrides)) {
        const result = eventTicketOverrideSchema.safeParse(override);
        if (!result.success) {
          const issue = result.error.issues[0];
          return { valid: false, error: `Tier ${override.tier}, ${issue.path.join('.')}. ${issue.message}` };
        }
      }
    } else if (state.ticketingType === 'custom' && hasCustomTicketChanges(state.tiers, state.initialValues)) {
      if (state.tiers.length === 0) return { valid: false, error: 'Add at least one ticket tier.' };
      for (const [index, tier] of state.tiers.entries()) {
        const result = eventTicketTierSchema.safeParse(buildTicketTier(tier));
        if (!result.success) {
          const issue = result.error.issues[0];
          return { valid: false, error: `Tier ${index + 1}, ${issue.path.join('.')}. ${issue.message}` };
        }
      }
    }
  } else if (step === 3) {
    if (!state.bannerImage) {
      return { valid: false, error: 'Cover image is required.' };
    }
  }
  return { valid: true };
}

export function validateEventFormAll(
  state: EventFormValidationState
): { valid: boolean; error?: string } {
  for (let step = 0; step <= 3; step++) {
    const result = validateEventFormStep(step, state);
    if (!result.valid) return result;
  }
  return { valid: true };
}

export function normalizeInitialEventForm(initialValues: Partial<AdminEvent>) {
  const formatIsoDate = (d?: string | Date) => (d ? new Date(d).toISOString().slice(0, 16) : '');

  return {
    title: initialValues.title || '',
    description: initialValues.description || '',
    category: initialValues.category || 'concert',
    status: initialValues.status || EventStatus.PUBLISHED,
    startDate: formatIsoDate(initialValues.startDate),
    endDate: formatIsoDate(initialValues.endDate),
    bookingStartDate: formatIsoDate(initialValues.bookingStartDate),
    bookingEndDate: formatIsoDate(initialValues.bookingEndDate),
    venue: initialValues.venue || '',
    organizerName: initialValues.organizerName || '',
    refundPolicy: initialValues.refundPolicy || '',
    highlightsInput: initialValues.highlights?.join(', ') || '',
    countryCode: initialValues.countryCode || 'US',
    convenienceFee: initialValues.convenienceFee ?? ('' as const),
    taxPercentage: initialValues.taxPercentage ?? ('' as const),
    tags: initialValues.tags?.join(', ') || '',
    requireTerms: initialValues.requireTerms ?? true,
    requireAgeConfirmation: !!initialValues.requireAgeConfirmation,
    ageRestriction: initialValues.ageRestriction ?? 18,
    bannerImage: initialValues.bannerImage || null,
    posterImage: initialValues.posterImage || null,
    galleryImages: initialValues.galleryImages || [],
    ticketingType: initialValues.ticketProfileId ? ('profile' as const) : ('custom' as const),
    selectedProfileId: initialValues.ticketProfileId || '',
    overrides: getInitialTicketOverrides(initialValues),
    tiers: getInitialTiers(initialValues),
  };
}

export interface BuildEventPayloadParams {
  title: string;
  description: string;
  category: string;
  status: EventStatus;
  bannerImage: CloudinaryImage | null;
  posterImage: CloudinaryImage | null;
  galleryImages: CloudinaryImage[];
  venue: string;
  startDate: string;
  endDate: string;
  bookingStartDate: string;
  bookingEndDate: string;
  requireTerms: boolean;
  requireAgeConfirmation: boolean;
  ageRestriction: number | '';
  tags: string;
  highlightsInput: string;
  refundPolicy: string;
  organizerName: string;
  countryCode: string;
  convenienceFee: number | '';
  taxPercentage?: number | '';
  ticketingType: 'custom' | 'profile';
  selectedProfileId: string;
  overrides: EventTicketOverrideValues;
  tiers: TicketTierInput[];
}

export function buildEventFormPayload(params: BuildEventPayloadParams, initialValues?: Partial<AdminEvent>): AdminEventWritePayload {
  const generatedSlug = params.title.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^[-]+|[-]+$/g, '');
  const isProfileType = params.ticketingType === 'profile';
  const country = getCountryConfig(params.countryCode);
  const payload: AdminEventWritePayload = {
    title: params.title.trim(),
    slug: generatedSlug,
    description: params.description.trim(),
    category: params.category,
    status: params.status,
    bookingMode: initialValues ? undefined : BookingMode.GENERAL_ADMISSION,
    bannerImage: params.bannerImage!,
    posterImage: params.posterImage ?? undefined,
    galleryImages: params.galleryImages.length > 0 ? params.galleryImages : undefined,
    venue: params.venue.trim(),
    startDate: new Date(params.startDate).toISOString(),
    endDate: params.endDate ? new Date(params.endDate).toISOString() : undefined,
    requireTerms: params.requireTerms,
    requireAgeConfirmation: params.requireAgeConfirmation,
    ageRestriction: params.requireAgeConfirmation && params.ageRestriction ? Number(params.ageRestriction) : undefined,
    tags: params.tags.split(',').map((t) => t.trim()).filter(Boolean),
    highlights: Array.from(new Set(params.highlightsInput.split(',').map((h) => h.trim()).filter(Boolean))),
    bookingStartDate: params.bookingStartDate ? new Date(params.bookingStartDate).toISOString() : undefined,
    bookingEndDate: params.bookingEndDate ? new Date(params.bookingEndDate).toISOString() : undefined,
    refundPolicy: params.refundPolicy.trim() || undefined,
    organizerName: params.organizerName.trim() || undefined,
    countryCode: country.countryCode,
    currency: country.currency,
    taxLabel: country.taxLabel,
    locale: country.locale,
    ...eventPricingSchema.parse(getPricingInput(params, initialValues)),
  };

  if (isProfileType) {
    if (initialValues?.ticketProfileId !== params.selectedProfileId) {
      payload.ticketProfileId = params.selectedProfileId;
    }
    if (hasProfileTicketChanges({ ...params, initialValues })) {
      payload.ticketOverrides = getTicketOverrides(params.overrides).map((override) => eventTicketOverrideSchema.parse(override));
    }
    // The create contract requires a positive value before the server resolves the profile.
    if (!initialValues) payload.totalCapacity = 1;
  } else if (hasCustomTicketChanges(params.tiers, initialValues)) {
    if (!initialValues || initialValues.ticketProfileId) {
      payload.ticketProfileId = null;
      payload.ticketOverrides = [];
    }
    const ticketTiers = params.tiers.map((tier) => eventTicketTierSchema.parse(buildTicketTier(tier)));
    payload.ticketTiers = ticketTiers;
    if (!initialValues) payload.totalCapacity = ticketTiers.reduce((sum, tier) => sum + tier.totalCapacity, 0);
  }

  return payload;
}
