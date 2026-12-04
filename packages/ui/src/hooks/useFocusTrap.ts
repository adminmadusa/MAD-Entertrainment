'use client';

import { useEffect, useRef } from 'react';

export interface UseFocusTrapOptions {
  isActive: boolean;
  onClose?: () => void;
  shouldRestoreFocus?: boolean;
}

const activeTraps: HTMLElement[] = [];
const focusableSelector = [
  'a[href]',
  'area[href]',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  'button:not([disabled])',
  '[tabindex="0"]',
  '[contenteditable]',
].join(',');

function getFocusableElements(container: HTMLElement) {
  return Array.from(container.querySelectorAll<HTMLElement>(focusableSelector)).filter(
    (element) => element.tabIndex >= 0 && getComputedStyle(element).visibility === 'visible' &&
      !element.closest('[hidden], [inert], [aria-hidden="true"]') &&
      element.checkVisibility?.() !== false,
  );
}

export function useFocusTrap<T extends HTMLElement>({
  isActive,
  onClose,
  shouldRestoreFocus = true,
}: UseFocusTrapOptions) {
  const containerRef = useRef<T>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const container = containerRef.current;
    if (!isActive || !container) return;

    const previousElement = document.activeElement;
    activeTraps.push(container);
    (getFocusableElements(container)[0] ?? container).focus({ preventScroll: true });

    function handleKeyDown(event: KeyboardEvent) {
      if (activeTraps.at(-1) !== container) return;
      if (event.key === 'Escape' && onCloseRef.current) {
        event.preventDefault();
        onCloseRef.current();
      }
      if (event.key !== 'Tab') return;

      const elements = getFocusableElements(container);
      const first = elements[0];
      const last = elements.at(-1);
      const active = document.activeElement;
      if (!elements.includes(active as HTMLElement) || active === (event.shiftKey ? first : last)) {
        event.preventDefault();
        (event.shiftKey ? last ?? container : first ?? container).focus({ preventScroll: true });
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      const wasTop = activeTraps.at(-1) === container;
      activeTraps.splice(activeTraps.indexOf(container), 1);
      if (!shouldRestoreFocus || !wasTop) return;
      const remaining = activeTraps.at(-1);
      const target = previousElement instanceof HTMLElement && previousElement.isConnected &&
        (!remaining || remaining.contains(previousElement))
        ? previousElement
        : remaining;
      target?.focus({ preventScroll: true });
    };
  }, [isActive, shouldRestoreFocus]);

  return containerRef;
}
