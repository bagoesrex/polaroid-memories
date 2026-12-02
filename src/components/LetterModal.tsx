import type { GiftConfig } from '../types';
import { ModalBackdrop } from './ModalBackdrop';

interface LetterModalProps {
  config: GiftConfig;
  onClose: () => void;
}

export function LetterModal({ config, onClose }: LetterModalProps) {
  return (
    <ModalBackdrop ariaLabel="Surat personal" onClose={onClose}>
      <article className="letter-sheet">
        <p className="letter-date">JAKARTA · {config.letterDate}</p>
        <h2 className="letter-salutation">Untuk {config.recipient},</h2>
        <p className="letter-body">{config.letterBody}</p>
        <p className="letter-sign">selalu untukmu, {config.sender}</p>
      </article>
      <div className="modal-controls">
        <button
          type="button"
          className="ghost-btn"
          onClick={onClose}
        >
          Lipat Kembali
        </button>
      </div>
    </ModalBackdrop>
  );
}
