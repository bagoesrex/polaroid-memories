import { memo } from 'react';
import type { Memory } from '../types';

interface PrintsGridProps {
  prints: Memory[];
  onSelectPrint: (index: number) => void;
}

export const PrintsGrid = memo(function PrintsGrid({ prints, onSelectPrint }: PrintsGridProps) {
  return (
    <div className="prints-grid" aria-live="polite">
      {prints.map((memory, index) => (
        <button
          key={memory.id}
          type="button"
          className="polaroid-print"
          style={{ transform: `rotate(${memory.tilt}deg)` }}
          aria-label={`Buka foto ${memory.caption}`}
          onClick={() => onSelectPrint(index)}
        >
          <span className="img-box">
            <img
              src={memory.image}
              alt={memory.caption}
              width={736}
              height={652}
              decoding="async"
            />
          </span>
          <span className="caption">{memory.caption}</span>
          <span className="flip-badge">balik ↻</span>
        </button>
      ))}
    </div>
  );
});
