import type { PaginationMeta } from './common.types';

export interface UserListItem {
  id: string | null;
  name: string;
  email: string;
  phone: string;
  accountType: 'registered' | 'guest';
  loginVia?: 'google' | 'otp' | 'guest';
  isActive?: boolean;
  totalBookings: number;
  createdAt: string;
  lastLogin?: string | null;
}

export interface UsersResponse {
  success: boolean;
  data: {
    items: UserListItem[];
    pagination: PaginationMeta;
  };
  message?: string;
}


export interface UserDetailResponse {
  success: boolean;
  data: {
    profile: {
      id: string | null;
      name: string;
      email: string;
      phone: string;
      accountType: 'registered' | 'guest';
      loginVia?: 'google' | 'otp' | 'guest';
      isActive?: boolean;
      lastLogin: string | null;
      createdAt: string;
      totalBookings: number;
      totalTickets: number;
      totalSpend: number;
      lifetimeGrossSpend: number;
      lifetimeRefunds: number;
      lifetimeNetSpend: number;
    };
    bookings: Array<{
      _id: string;
      bookingId: string;
      eventId: {
        _id: string;
        title: string;
        startDate: string;
      } | null;
      status: string;
      purchaseDate: string;
      ticketCount: number;
      totalAmount: number;
      currency: string;
      tickets: Array<{
        ticketId: string;
        tierName: string;
        admits: number;
        seatInfo?: {
          row?: string;
          number?: number;
          section?: string;
        } | null;
        scannedAt: string | null;
      }>;
      ticketsScanned: number;
      ticketsRemaining: number;
      refunds: Array<{
        refundId: string;
        amount: number;
        currency: string;
        reason?: string;
        status: string;
        processedAt: string | null;
      }>;
    }>;
  };
  message?: string;
}

export interface UserToggleActiveResponse {
  success: boolean;
  data: {
    id: string;
    email: string;
    isActive: boolean;
  };
  message?: string;
}
