import crypto from 'crypto';

import { Types } from 'mongoose';

import { DEFAULT_COUNTRY, fromMinorUnits, getCountryConfig, toMinorUnits } from '@mad/shared';

import { AppError } from '../../../middleware/error.middleware';
import { Coupon } from '../../../models/coupon.schema';

export function generateSelectionFingerprint(data: {
  eventId: string;
  tickets: {
    tier: string;
    quantity: number;
    seats?: { seatId: string }[];
  }[];
  couponCode?: string;
}): string {
  const normalizedCoupon = data.couponCode ? data.couponCode.toUpperCase().trim() : '';
  const normalizedTickets = data.tickets
    .map((t) => {
      const sortedSeats = t.seats
        ? t.seats
            .map((s) => s.seatId)
            .filter(Boolean)
            .sort()
        : [];
      return {
        tier: t.tier,
        quantity: t.quantity,
        seats: sortedSeats,
      };
    })
    .sort((a, b) => a.tier.localeCompare(b.tier));

  const rawSelection = {
    eventId: data.eventId,
    tickets: normalizedTickets,
    couponCode: normalizedCoupon,
  };

  const jsonStr = JSON.stringify(rawSelection);
  return crypto.createHash('sha256').update(jsonStr).digest('hex');
}

export async function calculateBookingPricing(params: {
  event: any;
  consolidatedTickets: Array<{
    tier: string;
    quantity: number;
    seats?: { seatId: string; section?: string }[];
  }>;
  couponCode?: string;
}) {
  const { event, consolidatedTickets, couponCode } = params;
  const countryConfig = getCountryConfig(event.countryCode);
  // Existing non-USD rates round to major units. USD rates round to cents.
  const adjustmentUnit = countryConfig.currency === DEFAULT_COUNTRY.currency ? 1 : toMinorUnits(1);
  const roundAdjustment = (minorUnits: number) => Math.round(minorUnits / adjustmentUnit) * adjustmentUnit;
  const eventTaxRate = event.taxPercentage ?? countryConfig.defaultTax;

  // Keep amounts in minor units until writing the booking response fields.
  let subtotal = 0;
  let totalTicketsCount = 0;
  let totalGst = 0;
  const finalTickets: any[] = [];

  for (const ticketReq of consolidatedTickets) {
    const tierConfig = event.ticketTiers.find(
      (t: any) => t.tier === ticketReq.tier && t.isActive
    );
    if (!tierConfig) {
      throw AppError.badRequest(`Ticket tier "${ticketReq.tier}" is invalid or inactive`);
    }

    if (tierConfig.availabilityWindow?.startDate && tierConfig.availabilityWindow?.endDate) {
      const now = new Date();
      if (
        now < new Date(tierConfig.availabilityWindow.startDate) ||
        now > new Date(tierConfig.availabilityWindow.endDate)
      ) {
        throw AppError.badRequest(
          `Ticket tier "${tierConfig.name}" is not currently available for purchase`
        );
      }
    }

    if (tierConfig.minPerBooking && ticketReq.quantity < tierConfig.minPerBooking) {
      throw AppError.badRequest(
        `Minimum ${tierConfig.minPerBooking} tickets required for tier "${tierConfig.name}"`
      );
    }

    if (tierConfig.maxPerBooking && ticketReq.quantity > tierConfig.maxPerBooking) {
      throw AppError.badRequest(
        `Maximum ${tierConfig.maxPerBooking} tickets allowed for tier "${tierConfig.name}"`
      );
    }

    const groupSize = tierConfig.groupSize || 1;
    const capacityConsumed = ticketReq.quantity * groupSize;
    if (tierConfig.soldCount + capacityConsumed > tierConfig.totalCapacity) {
      throw AppError.badRequest(
        `Requested quantity for tier "${tierConfig.name}" exceeds remaining capacity`
      );
    }

    const pricePerTicket = toMinorUnits(tierConfig.price);
    const baseTierPrice = Math.max(0, pricePerTicket - toMinorUnits(tierConfig.discount ?? 0));
    const grossTierSubtotal = baseTierPrice * ticketReq.quantity;

    let tierOfferDiscount = 0;
    const offer = tierConfig.offerRules;
    if (offer && offer.discountType && offer.discountType !== 'none') {
      const minQty =
        typeof offer.minQtyRequired === 'number' && offer.minQtyRequired > 0
          ? offer.minQtyRequired
          : 1;
      if (ticketReq.quantity >= minQty && baseTierPrice > 0) {
        if (
          typeof offer.buyQty === 'number' &&
          offer.buyQty > 0 &&
          typeof offer.freeTicketQty === 'number' &&
          offer.freeTicketQty > 0
        ) {
          const bundleSize = offer.buyQty + offer.freeTicketQty;
          const completeBundles = Math.floor(ticketReq.quantity / bundleSize);
          const freeTicketsCount = completeBundles * offer.freeTicketQty;
          tierOfferDiscount = Math.min(grossTierSubtotal, freeTicketsCount * baseTierPrice);
        } else if (offer.discountType === 'percentage') {
          const pct = Math.min(100, Math.max(0, offer.discountValue || 0));
          tierOfferDiscount = roundAdjustment((grossTierSubtotal * pct) / 100);
        } else if (offer.discountType === 'flat') {
          const perTicketDisc = Math.min(baseTierPrice, Math.max(0, toMinorUnits(offer.discountValue ?? 0)));
          tierOfferDiscount = perTicketDisc * ticketReq.quantity;
        }
      }
    }

    const tierSubtotal = Math.max(0, grossTierSubtotal - tierOfferDiscount);

    const tierTaxPercent = tierConfig.taxPercent ?? eventTaxRate;
    const tierGst = roundAdjustment((tierSubtotal * tierTaxPercent) / 100);

    subtotal += tierSubtotal;
    totalGst += tierGst;
    totalTicketsCount += ticketReq.quantity * groupSize;

    finalTickets.push({
      tier: ticketReq.tier,
      tierName: tierConfig.name,
      quantity: ticketReq.quantity,
      pricePerTicket: fromMinorUnits(pricePerTicket),
      subtotal: fromMinorUnits(tierSubtotal),
      seats: ticketReq.seats || [],
    });
  }

  if (totalTicketsCount <= 0) {
    throw AppError.badRequest('Must book at least 1 ticket');
  }

  const baseFee = toMinorUnits(event.convenienceFee ?? countryConfig.defaultConvenienceFee);
  const convenienceFee = baseFee * totalTicketsCount;
  const convenienceFeeGst = roundAdjustment((convenienceFee * eventTaxRate) / 100);

  let discount = 0;
  let couponId: Types.ObjectId | undefined;
  if (couponCode) {
    const coupon = await Coupon.findOne({ code: couponCode.toUpperCase() });
    if (!coupon || !coupon.isActive) {
      throw AppError.badRequest('Coupon is invalid or inactive');
    }

    const now = new Date();
    if (now < new Date(coupon.validFrom) || now > new Date(coupon.validUntil)) {
      throw AppError.badRequest('Coupon validity has expired');
    }

    if (coupon.usedCount >= coupon.usageLimit) {
      throw AppError.badRequest('Coupon usage limit reached');
    }

    if (coupon.minOrderAmount && subtotal < toMinorUnits(coupon.minOrderAmount)) {
      throw AppError.badRequest(
        `Minimum subtotal order amount of ${countryConfig.symbol}${coupon.minOrderAmount} is required for this coupon`
      );
    }

    if (coupon.applicableEventIds && coupon.applicableEventIds.length > 0) {
      const hasEvent = coupon.applicableEventIds.some(
        (id: any) => id.toString() === event._id.toString()
      );
      if (!hasEvent) {
        throw AppError.badRequest('Coupon is not applicable to this event');
      }
    }

    if (coupon.applicableCategories && coupon.applicableCategories.length > 0) {
      if (!coupon.applicableCategories.includes(event.category)) {
        throw AppError.badRequest('Coupon is not applicable to this category of events');
      }
    }

    if (coupon.discountType === 'percentage') {
      discount = roundAdjustment((subtotal * coupon.discountValue) / 100);
      if (coupon.maxDiscount) {
        discount = Math.min(discount, toMinorUnits(coupon.maxDiscount));
      }
    } else {
      discount = toMinorUnits(coupon.discountValue);
    }

    if (discount > subtotal) {
      discount = subtotal;
    }

    couponId = coupon._id as Types.ObjectId;
  }

  const netTicketSubtotal = Math.max(0, subtotal - discount);
  const netTicketGst =
    subtotal > 0 ? roundAdjustment(netTicketSubtotal * (totalGst / subtotal)) : 0;
  const gst = netTicketGst + convenienceFeeGst;
  const totalAmount = Math.max(0, netTicketSubtotal + convenienceFee + gst);

  return {
    finalTickets,
    subtotal: fromMinorUnits(subtotal),
    convenienceFee: fromMinorUnits(convenienceFee),
    gst: fromMinorUnits(gst),
    discount: fromMinorUnits(discount),
    totalAmount: fromMinorUnits(totalAmount),
    totalTicketsCount,
    couponId,
    countryConfig,
  };
}
