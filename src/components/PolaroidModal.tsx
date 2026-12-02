import { useState } from 'react';
import type { Memory } from '../types';
import { ModalBackdrop } from './ModalBackdrop';

interface PolaroidModalProps {
  memory: Memory;
  index: number;
  sender: string;
  onClose: () => void;
  onPlayFlipSound: () => void;
}

export function PolaroidModal({
  memory,
  index,
  sender,
  onClose,
  onPlayFlipSound,
}: PolaroidModalProps) {
  const [isFlipped, setIsFlipped] = useState(false);

  const handleToggleFlip = () => {
    setIsFlipped((prev) => !prev);
    onPlayFlipSound();
  };

  return (
    <ModalBackdrop ariaLabel="Detail foto polaroid" onClose={onClose}>
      <button
        type="button"
        className="flip-scene"
        title="Klik untuk membalik foto"
        aria-label="Balik foto polaroid"
        aria-pressed={isFlipped}
        onClick={handleToggleFlip}
      >
        <span className={`flip-card ${isFlipped ? 'flipped' : ''}`}>
          <span className="flip-face flip-front">
            <span className="big-img">
              <img
                src={memory.image}
                alt={memory.caption}
                width={736}
                height={652}
                decoding="async"
              />
            </span>
            <span className="big-caption">{memory.caption}</span>
            <span className="big-date">{memory.date}</span>
          </span>
          <span className="flip-face flip-back">
            <span className="back-stamp">
              <span>GIFTKUY INSTANT FILM</span>
              <span>#{String(index + 1).padStart(2, '0')}</span>
            </span>
            <span className="back-note">{memory.backNote}</span>
            <span className="back-sign">— {sender}</span>
          </span>
        </span>
      </button>
      <div className="modal-controls">
        <button
          type="button"
          className="ghost-btn"
          onClick={handleToggleFlip}
        >
          Balik Foto
        </button>
        <button
          type="button"
          className="ghost-btn"
          onClick={onClose}
        >
          Taruh Kembali
        </button>
      </div>
    </ModalBackdrop>
  );
}
