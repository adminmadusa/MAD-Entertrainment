import { IBooking } from '../../../models/booking.schema';
import { ITicket } from '../../../models/ticket.schema';
import type { BookingDetailsResponse, MyBookingsResponse, TicketAvailability } from '@mad/types';

export interface BookingQueryResult extends Omit<BookingDetailsResponse, 'booking' | 'tickets'> {
  booking: IBooking;
  tickets: ITicket[];
  ticketAvailability?: TicketAvailability;
}

export interface MyBookingsResult extends Omit<MyBookingsResponse, 'bookings' | 'tickets'> {
  bookings: IBooking[];
  tickets: ITicket[];
  ticketAvailabilityMap?: Record<string, TicketAvailability>;
}

export interface BookingAccessContext {
  userId?: string;
  sessionId?: string;
}

export interface CreateBookingRequest {
  eventId: string;
  guestName?: string;
  guestEmail?: string;
  guestPhone?: string;
  tickets: {
    tier: string;
    quantity: number;
    seats?: {
      seatId: string;
      row: string;
      number: number;
      section?: string;
    }[];
  }[];
  couponCode?: string;
}

export interface SaveCheckoutRequest {
  firstName: string;
  lastName: string;
  guestEmail: string;
  guestPhone: string;
  keepUpdated?: boolean;
  sendBestEvents?: boolean;
}
