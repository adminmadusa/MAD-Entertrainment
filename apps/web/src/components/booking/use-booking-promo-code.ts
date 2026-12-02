'use client';

import { useState } from 'react';

export function useBookingPromoCode() {
  const [couponCode, setCouponCode] = useState('');
  const [couponApplied, setCouponApplied] = useState(false);
  const [couponMessage, setCouponMessage] = useState<{ type: 'error'; text: string } | null>(null);
  const [showCelebration, setShowCelebration] = useState(false);

  function onApplyCoupon(event: React.FormEvent) {
    event.preventDefault();
    if (!couponCode.trim()) return;
    setCouponApplied(true);
    setCouponMessage(null);
    setShowCelebration(true);
  }

  function onRemoveCoupon() {
    setCouponCode('');
    setCouponApplied(false);
    setCouponMessage(null);
  }

  function onCouponChange(event: React.ChangeEvent<HTMLInputElement>) {
    setCouponCode(event.target.value);
    if (couponApplied) {
      setCouponApplied(false);
      setCouponMessage(null);
    }
  }

  function onCouponError() {
    setCouponApplied(false);
    setCouponMessage({ type: 'error', text: '⚠ Unable to apply promo code. Please check and try again.' });
  }

  return {
    couponCode, couponApplied, couponMessage, showCelebration, setShowCelebration,
    onApplyCoupon, onRemoveCoupon, onCouponChange, onCouponError,
  };
}
