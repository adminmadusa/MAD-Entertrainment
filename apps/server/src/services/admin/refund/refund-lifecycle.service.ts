import { Types, type ClientSession } from 'mongoose';
import { BookingStatus, PaymentStatus, RefundStatus, isFullRefund } from '@mad/shared';

import { AppError } from '../../../middleware/error.middleware';
import { Booking } from '../../../models/booking.schema';
import { Payment } from '../../../models/payment.schema';
import { Refund, IRefund } from '../../../models/refund.schema';
import { Ticket } from '../../../models/ticket.schema';
import { runInTransaction } from '../../../utils/transaction';
import { BookingLifecycleService } from '../../public/booking/booking-lifecycle.service';
import { cancelBooking } from '../booking.service';
import { RefundValidationService } from './refund-validation.service';

async function assertSelectedRefundScope(
  bookingId: Types.ObjectId,
  ticketIds: string[],
  fullRefund: boolean,
  session: ClientSession | undefined,
) {
  const ids = [...new Set(ticketIds.map(String))];
  const active = { bookingId, status: 'active' };
  const selected = await Ticket.countDocuments({ ...active, _id: { $in: ids } }).session(session || null);
  if (selected !== ids.length) throw AppError.badRequest('One or more selected tickets are no longer active');
  const allSelected = selected === await Ticket.countDocuments(active).session(session || null);
  if (fullRefund && !allSelected) {
    throw AppError.badRequest('A full refund must include all remaining tickets');
  }
  if (allSelected && !fullRefund) throw AppError.badRequest('Use Cancel Entire Booking to cancel all remaining tickets');
}

export class RefundLifecycleService {
  /**
   * Creates a new Refund request record inside a transaction.
   */
  static async createRefundRecord(data: {
    bookingId: string;
    paymentId: string;
    amount: number;
    reason?: string;
    idempotencyKey: string;
    origin?: string;
    recoveryReason?: string;
    cancelTickets?: boolean;
    ticketIds?: string[];
  }): Promise<IRefund> {
    return await runInTransaction(async (session) => {
      const safePaymentId = String(data.paymentId);
      const payment = await Payment.findById(
        Types.ObjectId.isValid(safePaymentId) ? new Types.ObjectId(safePaymentId) : safePaymentId
      ).session(session);
      if (!payment) {
        throw AppError.notFound('Payment record not found');
      }

      // Delegate payment validation constraints (early validation check)
      RefundValidationService.validateRefundCreationConstraints({
        bookingId: data.bookingId,
        paymentId: data.paymentId,
        amount: data.amount,
        payment,
        booking: null,
        existingSum: 0,
      });

      const safeBookingId = String(data.bookingId);
      const booking = await Booking.findById(
        Types.ObjectId.isValid(safeBookingId) ? new Types.ObjectId(safeBookingId) : safeBookingId
      ).session(session);
      if (!booking) {
        throw AppError.notFound('Booking record not found');
      }

      // Check for existing refund request with same idempotency key if provided
      const existingRefund = await Refund.findOne({
        idempotencyKey: String(data.idempotencyKey),
        status: { $in: [RefundStatus.REQUESTED, RefundStatus.PROCESSING, RefundStatus.COMPLETED] },
      }).session(session);
      if (existingRefund) {
        return existingRefund;
      }

      // Fetch existing refunds to compute cumulative balance
      const existingRefunds = await Refund.find({
        paymentId: payment._id,
        status: { $in: [RefundStatus.PROCESSING, RefundStatus.COMPLETED] },
      }).session(session);
      const existingSum = existingRefunds.reduce((sum, r) => sum + r.amount, 0);

      // Delegate final validation constraints (booking and sum checks)
      RefundValidationService.validateRefundCreationConstraints({
        bookingId: data.bookingId,
        paymentId: data.paymentId,
        amount: data.amount,
        payment,
        booking,
        existingSum,
      });

      if (data.cancelTickets && data.ticketIds?.length) {
        await assertSelectedRefundScope(
          booking._id as Types.ObjectId, data.ticketIds, isFullRefund(existingSum, data.amount, payment.amount), session,
        );
      }

      const refund = new Refund({
        bookingId: data.bookingId,
        paymentId: data.paymentId,
        amount: data.amount,
        reason: data.reason,
        status: RefundStatus.REQUESTED,
        idempotencyKey: data.idempotencyKey,
        origin: data.origin || 'manual',
        recoveryReason: data.recoveryReason,
        cancelTickets: data.cancelTickets || false,
        ticketIds: data.ticketIds,
      });
      return await refund.save({ session });
    });
  }

  /**
   * Phase 1: Atomically locks and reserves the refund and parent payment/booking.
   */
  static async claimRefundRecord(id: string, checkCancellationScope = true): Promise<{
    refund: IRefund;
    payment: any;
    booking: any;
    totalRefundedSoFar: number;
    scannedTicketsCount: number;
  }> {
    return await runInTransaction(async (session) => {
      const refund = await Refund.findOneAndUpdate(
        { _id: id, status: RefundStatus.REQUESTED },
        { $set: { status: RefundStatus.PROCESSING } },
        { session, new: true }
      );
      if (!refund) {
        throw AppError.badRequest('Refund request not found or has already been processed');
      }

      const payment = await Payment.findOneAndUpdate(
        { _id: refund.paymentId },
        { $set: { updatedAt: new Date() } },
        { new: true }
      ).session(session);
      if (!payment) {
        throw AppError.notFound('Payment record not found');
      }

      const booking = await Booking.findById(refund.bookingId).session(session);
      if (!booking) {
        throw AppError.notFound('Booking record not found');
      }

      // Early integrity assertion (Run before database queries to prevent hangs / mock leakage)
      RefundValidationService.assertProductionRefundIntegrity(
        [id, refund.paymentId.toString(), payment.gatewayPaymentId, payment.gatewayOrderId],
        {
          bookingId: refund.bookingId.toString(),
          paymentId: refund.paymentId.toString(),
          gateway: payment.gateway,
          requestSource: 'process_refund',
        }
      );

      // Fetch dynamic ticket/refund count state
      const ticketQuery: any = { bookingId: booking._id, scannedAt: { $ne: null } };
      if (refund.ticketIds && refund.ticketIds.length > 0) {
        ticketQuery._id = { $in: refund.ticketIds };
      }
      const scannedTickets = await Ticket.find(ticketQuery).session(session as any);
      const scannedTicketsCount = scannedTickets.length;

      const existingRefunds = await Refund.find({
        paymentId: payment._id,
        status: { $in: [RefundStatus.PROCESSING, RefundStatus.COMPLETED] },
        _id: { $ne: refund._id }
      }).session(session);
      const totalRefundedSoFar = existingRefunds.reduce((sum, r) => sum + r.amount, 0);

      if (checkCancellationScope && refund.cancelTickets && refund.ticketIds?.length) {
        if (!session) throw new AppError('Selected-ticket refunds require a database transaction', 503);
        await assertSelectedRefundScope(
          booking._id as Types.ObjectId,
          refund.ticketIds.map(String),
          isFullRefund(totalRefundedSoFar, refund.amount, payment.amount),
          session,
        );
        booking.bookingVersion += 1;
        await booking.save({ session });
      }

      return { refund, payment, booking, totalRefundedSoFar, scannedTicketsCount };
    });
  }

  /**
   * Reverts the processing status back to requested on Phase 1/Phase 2 failure.
   */
  static async revertClaimRefundRecord(id: string): Promise<void> {
    await Refund.updateOne(
      { _id: id, status: RefundStatus.PROCESSING },
      { $set: { status: RefundStatus.REQUESTED } }
    );
  }

  /**
   * Reject path: Marks the refund request as FAILED inside a transaction.
   *
   * Design note: Admin rejections and gateway failures both resolve to
   * RefundStatus.FAILED ('failed'). There is no distinct 'rejected' value in
   * the database schema — this is intentional so that both terminal failure
   * states are queried and reported uniformly. The adminNotes field carries
   * the human-readable rejection reason for audit purposes.
   */
  static async rejectRefund(
    refund: any,
    adminNotes?: string
  ): Promise<{ updated: any; cancelPostCommitPayload: null }> {
    return await runInTransaction(async (session) => {
      refund.status = RefundStatus.FAILED;
      refund.adminNotes = adminNotes;
      refund.processedAt = new Date();
      await refund.save({ session });
      return { updated: refund, cancelPostCommitPayload: null };
    });
  }

  /**
   * Persists the gateway refund ID immediately to minimize consistency window.
   */
  static async persistGatewayRefundId(refundId: string, gatewayRefundId: string): Promise<void> {
    await Refund.updateOne(
      { _id: refundId },
      { $set: { gatewayRefundId } }
    );
  }

  /**
   * Phase 3: Finalizes the refund approval status, updates payment, and cancels bookings.
   */
  static async finalizeRefundApproval(params: {
    refund: any;
    adminNotes?: string;
    gatewayRefundId?: string;
    totalRefundedSoFar: number;
    bookingId: string;
    paymentId: string;
    cancelTickets?: boolean;
    actor?: { id: string; role: string };
  }): Promise<{ updated: any; cancelPostCommitPayload: any }> {
    const { refund, adminNotes, gatewayRefundId, totalRefundedSoFar, bookingId, paymentId, cancelTickets, actor } = params;

    return await runInTransaction(async (session) => {
      refund.status = RefundStatus.COMPLETED;
      refund.adminNotes = adminNotes;
      if (gatewayRefundId) {
        refund.gatewayRefundId = gatewayRefundId;
      }
      refund.processedAt = new Date();
      await refund.save({ session });

      const freshBooking = await Booking.findById(bookingId).session(session);
      if (!freshBooking) {
        throw AppError.notFound('Booking record not found');
      }

      const payment = await Payment.findById(paymentId).session(session);
      if (!payment) {
        throw AppError.notFound('Payment record not found');
      }

      const isFullRefundStatus = isFullRefund(totalRefundedSoFar, refund.amount, payment.amount);
      const newPaymentStatus = isFullRefundStatus ? PaymentStatus.REFUNDED : PaymentStatus.PARTIALLY_REFUNDED;

      let cancelPostCommitPayload = null;

      if (isFullRefundStatus) {
        if (freshBooking.status === BookingStatus.CONFIRMED) {
          const cancelResult = await cancelBooking(
            bookingId,
            adminNotes || 'Admin Refund Processed',
            session,
            BookingStatus.REFUNDED,
            actor
          );
          if (cancelResult && cancelResult.postCommitPayload) {
            cancelPostCommitPayload = cancelResult.postCommitPayload;
          }
        } else if (freshBooking.status === BookingStatus.CANCELLED) {
          const b = await Booking.findById(bookingId).session(session);
          if (b) {
            b.status = BookingStatus.REFUNDED;
            b.bookingVersion += 1;
            await b.save({ session });
          }
        }
      } else if (cancelTickets) {
        if (freshBooking.status === BookingStatus.CONFIRMED) {
          if (refund.ticketIds && refund.ticketIds.length > 0) {
            if (!session) throw new AppError('Selected-ticket refunds require a database transaction', 503);
            const cancelResult = await BookingLifecycleService.cancelSpecificTickets(
              bookingId,
              refund.ticketIds,
              actor,
              session,
              adminNotes || refund.reason
            );
            if (cancelResult && cancelResult.postCommitPayload) {
              cancelPostCommitPayload = cancelResult.postCommitPayload;
            }
          } else {
            const cancelResult = await cancelBooking(
              bookingId,
              adminNotes || 'Admin Refund Processed',
              session,
              BookingStatus.CANCELLED,
              actor
            );
            if (cancelResult && cancelResult.postCommitPayload) {
              cancelPostCommitPayload = cancelResult.postCommitPayload;
            }
          }
        }
      }

      await Payment.findByIdAndUpdate(
        paymentId,
        { status: newPaymentStatus },
        { session }
      );

      return { updated: refund, cancelPostCommitPayload };
    });
  }
}
