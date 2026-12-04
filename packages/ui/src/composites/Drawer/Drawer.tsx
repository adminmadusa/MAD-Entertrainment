'use client';

import { forwardRef, useId } from 'react';

import { useDelayedUnmount } from '../../hooks/useDelayedUnmount';
import { useFocusTrap } from '../../hooks/useFocusTrap';
import { useOverlayScrollLock } from '../../hooks/useOverlayScrollLock';
import { X } from '../../icons';
import { cn } from '../../lib/cn';
import { MotionTokens } from '../../lib/motionTokens';
import { IconButton } from '../../primitives/IconButton';
import {
  drawerBackdropClasses,
  drawerContentBaseClasses,
  drawerSides,
  drawerHeaderClasses,
  drawerTitleClasses,
  drawerBodyClasses,
  drawerCloseClasses,
} from './Drawer.styles';
import type { DrawerProps } from './Drawer.types';

export const Drawer = forwardRef<HTMLDivElement, DrawerProps>(
  (
    {
      isOpen,
      onClose,
      side = 'right',
      title,
      ariaLabel,
      children,
      className,
      showHeader = true,
      id,
      lockScroll = true,
      showBackdrop = true,
      closeOnBackdropClick = true,
      backdropClassName,
    },
    _ref,
  ) => {
    const { isRendered, isVisible } = useDelayedUnmount(
      isOpen,
      0,
      MotionTokens.drawer.exit,
    );

    const drawerRef = useFocusTrap<HTMLDivElement>({
      isActive: isOpen && isRendered,
      onClose,
    });

    useOverlayScrollLock(isOpen && lockScroll);
    const generatedId = useId();
    const titleId = showHeader && title ? `${id ?? generatedId}-title` : undefined;

    if (!isRendered) return null;

    return (
      <>
        {showBackdrop && (
          <div
            className={cn(
              drawerBackdropClasses,
              isVisible ? 'opacity-100' : 'opacity-0 pointer-events-none',
              closeOnBackdropClick && 'cursor-pointer',
              backdropClassName,
            )}
            onClick={(e) => {
              if (closeOnBackdropClick && e.target === e.currentTarget) {
                onClose();
              }
            }}
            role="presentation"
            tabIndex={-1}
            aria-hidden="true"
          />
        )}
        <div
          ref={drawerRef}
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          aria-label={titleId ? undefined : ariaLabel ?? title ?? 'Drawer'}
          aria-labelledby={titleId}
          id={id}
          className={cn(
            drawerContentBaseClasses,
            drawerSides[side],
            isVisible ? 'translate-x-0 opacity-100' : side === 'right' ? 'translate-x-full opacity-0' : side === 'left' ? '-translate-x-full opacity-0' : side === 'bottom' ? 'translate-y-full opacity-0' : '-translate-y-full opacity-0',
            className,
          )}
        >
          {showHeader && (
            <div className={drawerHeaderClasses}>
              {title ? (
                <h5 id={titleId} className={drawerTitleClasses}>{title}</h5>
              ) : (
                <div />
              )}
              <IconButton
                variant="ghost"
                size="lg"
                aria-label="Close drawer"
                onClick={onClose}
                className={drawerCloseClasses}
              >
                <X className="h-5 w-5" />
              </IconButton>
            </div>
          )}
          <div className={cn(drawerBodyClasses, !showHeader && 'p-0')}>{children}</div>
        </div>
      </>
    );
  }
);

Drawer.displayName = 'Drawer';
