import { Button, Modal } from '@mad/ui';

interface LeaveCheckoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export function LeaveCheckoutModal({ isOpen, onClose, onConfirm }: LeaveCheckoutModalProps) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="sm"
      portal
      showCloseButton
      closeOnBackdropClick={true}
      ariaLabelledBy="leave-modal-title"
      className="max-w-[340px] p-5 bg-background border border-white/10 rounded-2xl shadow-2xl z-50"
    >
      <div className="text-center space-y-4">
        <div className="space-y-1 px-6">
          <h2 id="leave-modal-title" className="text-base font-bold text-white">Leave Checkout?</h2>
          <p className="text-xs text-text-muted leading-relaxed">
            If you leave now, you’ll need to reopen checkout to finish your booking.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <Button
            type="button"
            onClick={onClose}
            variant="secondary"
            className="min-h-11"
          >
            Stay
          </Button>
          <Button
            type="button"
            onClick={onConfirm}
            variant="danger"
            className="min-h-11"
          >
            Leave
          </Button>
        </div>
      </div>
    </Modal>
  );
}
