'use client';

import React, { useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { useDelayedUnmount } from '../../hooks/useDelayedUnmount';
import { useFocusTrap } from '../../hooks/useFocusTrap';
import { useOverlayScrollLock } from '../../hooks/useOverlayScrollLock';
import { X } from '../../icons';
import { cn } from '../../lib/cn';
import { MotionTokens } from '../../lib/motionTokens';
import {
  modalSizes,
  modalBackdropBaseClasses,
  modalBackdropPresentations,
  modalContentBaseClasses,
  modalContentPresentations,
  modalContentInitialStates,
  modalContentActiveStates,
  modalCloseButtonClasses,
  modalCloseIconClasses,
  modalDragHandleClasses,
} from './Modal.styles';
import type { ModalProps } from './Modal.types';

export function Modal({
  isOpen,
  onClose,
  size = 'md',
  showCloseButton = false,
  children,
  closeOnBackdropClick = false,
  enableSwipeToClose = false,
  presentation = 'centered',
  ariaLabel,
  ariaLabelledBy,
  ariaDescribedBy,
  className,
  lockScroll = true,
  portal = false,
}: ModalProps) {
  const { isRendered, isVisible } = useDelayedUnmount(
    isOpen,
    0,
    MotionTokens.modal.exit,
  );

  const modalRef = useFocusTrap<HTMLDivElement>({
    isActive: isOpen && isRendered,
    onClose,
  });
  useOverlayScrollLock(isOpen && lockScroll);

  const canSwipe = presentation === 'bottom-sheet' && enableSwipeToClose;
  const dragStart = useRef<number | null>(null);
  const [dragDistance, setDragDistance] = useState(0);

  function startDrag(event: React.PointerEvent<HTMLDivElement>) {
    if (!event.isPrimary || event.button !== 0) return;
    dragStart.current = event.clientY;
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function moveDrag(event: React.PointerEvent<HTMLDivElement>) {
    if (!event.isPrimary || dragStart.current === null) return;
    setDragDistance(Math.max(0, event.clientY - dragStart.current));
  }

  function finishDrag(event: React.PointerEvent<HTMLDivElement>) {
    if (!event.isPrimary || dragStart.current === null) return;
    const shouldClose = event.type === 'pointerup' && event.clientY - dragStart.current >= 96;
    dragStart.current = null;
    setDragDistance(0);
    if (shouldClose) onClose();
  }

  if (!isRendered) return null;

  const overlay = (
    <div
      className={cn(
        modalBackdropBaseClasses,
        modalBackdropPresentations[presentation],
        isVisible ? 'opacity-100' : 'opacity-0 pointer-events-none',
        closeOnBackdropClick && 'cursor-pointer'
      )}
      role="presentation"
      tabIndex={-1}
      onClick={(e) => {
        if (closeOnBackdropClick && e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        ref={modalRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={ariaLabel ?? (ariaLabelledBy ? undefined : 'Dialog')}
        aria-labelledby={ariaLabelledBy}
        aria-describedby={ariaDescribedBy}
        style={dragDistance > 0 ? { transform: `translateY(${dragDistance}px)`, transition: 'none' } : undefined}
        className={cn(
          modalContentBaseClasses,
          modalContentPresentations[presentation],
          isVisible ? modalContentActiveStates[presentation] : modalContentInitialStates[presentation],
          modalSizes[size],
          className
        )}
      >
        {canSwipe && (
          <div
            className={modalDragHandleClasses}
            aria-hidden="true"
            onPointerDown={startDrag}
            onPointerMove={moveDrag}
            onPointerUp={finishDrag}
            onPointerCancel={finishDrag}
            onLostPointerCapture={finishDrag}
          />
        )}
        {showCloseButton && (
          <button
            type="button"
            aria-label="Close dialog"
            onClick={onClose}
            className={modalCloseButtonClasses}
          >
            <X className={modalCloseIconClasses} />
          </button>
        )}
        {children}
      </div>
    </div>
  );

  return portal && typeof document !== 'undefined' ? createPortal(overlay, document.body) : overlay;
}

Modal.displayName = 'Modal';
