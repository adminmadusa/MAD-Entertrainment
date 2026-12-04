import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { describe, it, expect, vi } from 'vitest';

import { Modal } from './Modal';

describe('Modal Component', () => {
  it('does not render when isOpen is false', () => {
    const { container } = render(
      <Modal isOpen={false} onClose={vi.fn()}>
        <div>Modal Content</div>
      </Modal>
    );
    expect(container.firstChild).toBeNull();
  });

  it('renders children correctly when open', () => {
    render(
      <Modal isOpen={true} onClose={vi.fn()}>
        <div>Modal Content</div>
      </Modal>
    );
    expect(screen.getByText('Modal Content')).toBeInTheDocument();
  });

  it('renders close button and fires onClose when clicked', () => {
    const handleClose = vi.fn();
    render(
      <Modal isOpen={true} showCloseButton onClose={handleClose}>
        <div>Modal Content</div>
      </Modal>
    );
    const closeBtn = screen.getByRole('button', { name: 'Close dialog' });
    expect(closeBtn).toBeInTheDocument();
    expect(closeBtn).toHaveClass('absolute');
    fireEvent.click(closeBtn);
    expect(handleClose).toHaveBeenCalledTimes(1);
  });

  it('renders with default centered presentation', () => {
    render(
      <Modal isOpen={true} onClose={vi.fn()}>
        <div>Modal Content</div>
      </Modal>
    );
    const dialogContent = screen.getByRole('dialog');
    // Centered presentation should not have bottom-sheet specific classes
    expect(dialogContent.className).not.toContain('max-h-[calc(100dvh-env(safe-area-inset-top))]');
    expect(dialogContent.className).toContain('rounded-2xl');
  });

  it('renders with bottom-sheet presentation', () => {
    render(
      <Modal isOpen={true} presentation="bottom-sheet" onClose={vi.fn()}>
        <div>Modal Content</div>
      </Modal>
    );
    const dialogContent = screen.getByRole('dialog');
    // Bottom-sheet presentation should apply mobile-first bottom sheet classes
    expect(dialogContent.className).toContain('rounded-t-2xl');
    expect(dialogContent.className).toContain('overflow-y-auto');
  });

  it('only shows a drag handle when swipe dismissal is enabled', () => {
    const { rerender } = render(<Modal isOpen presentation="bottom-sheet" onClose={vi.fn()} />);
    expect(screen.getByRole('dialog').querySelector('.touch-none')).toBeNull();

    rerender(<Modal isOpen presentation="bottom-sheet" enableSwipeToClose onClose={vi.fn()} />);
    expect(screen.getByRole('dialog').querySelector('.touch-none')).not.toBeNull();
  });

  it('routes Escape to the top dialog and preserves the underlying scroll lock', () => {
    const closeParent = vi.fn();
    const closeChild = vi.fn();
    const tree = (childOpen: boolean) => (
      <Modal isOpen onClose={closeParent}>
        <button type="button">Open confirmation</button>
        <Modal isOpen={childOpen} onClose={closeChild} portal>
          <button type="button">Keep editing</button>
        </Modal>
      </Modal>
    );
    const { rerender } = render(tree(false));
    const trigger = screen.getByRole('button', { name: 'Open confirmation' });
    expect(trigger).toHaveFocus();

    rerender(tree(true));
    expect(screen.getByRole('button', { name: 'Keep editing' })).toHaveFocus();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(closeChild).toHaveBeenCalledOnce();
    expect(closeParent).not.toHaveBeenCalled();

    rerender(tree(false));
    expect(trigger).toHaveFocus();
    expect(document.body.style.overflow).toBe('hidden');
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(closeParent).toHaveBeenCalledOnce();
  });

  it('locks body scroll on mount and cleanly restores on close and repeated toggles', () => {
    const handleClose = vi.fn();
    const { rerender } = render(
      <Modal isOpen={true} onClose={handleClose} lockScroll={true}>
        <div>Modal Content</div>
      </Modal>
    );
    expect(document.body.style.overflow).toBe('hidden');

    rerender(
      <Modal isOpen={false} onClose={handleClose} lockScroll={true}>
        <div>Modal Content</div>
      </Modal>
    );
    expect(document.body.style.overflow).toBe('');

    // Reopen
    rerender(
      <Modal isOpen={true} onClose={handleClose} lockScroll={true}>
        <div>Modal Content</div>
      </Modal>
    );
    expect(document.body.style.overflow).toBe('hidden');

    // Reclose
    rerender(
      <Modal isOpen={false} onClose={handleClose} lockScroll={true}>
        <div>Modal Content</div>
      </Modal>
    );
    expect(document.body.style.overflow).toBe('');
  });
});
