import { memo } from 'react';
import type { Memory } from '../types';

interface EjectBayProps {
  isEjecting: boolean;
  isDeveloped: boolean;
  memory: Memory | null;
}

export const EjectBay = memo(function EjectBay({
  isEjecting,
  isDeveloped,
  memory,
}: EjectBayProps) {
  return (
    <div
      className={`eject-bay ${isEjecting ? 'ejecting' : ''}`}
      aria-hidden={!isEjecting}
    >
      <div className="ejecting-card">
        <div
          className={`ejecting-photo-frame ${isDeveloped ? 'developed' : ''}`}
        >
          {memory && (
            <img
              src={memory.image}
              alt={memory.caption}
              width={736}
              height={652}
              decoding="async"
              fetchPriority="high"
            />
          )}
        </div>
        <p className="ejecting-caption">{memory ? memory.caption : ''}</p>
      </div>
    </div>
  );
});
