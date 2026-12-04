import { useState, useEffect, useRef, useCallback, lazy, Suspense } from 'react';
import type { GiftConfig, Memory, ActiveModal } from './types';
import { DEFAULT_CONFIG, MEMORIES } from './data/memories';
import { playShutterAndMotorSfx, playPaperFlipSfx, warmupAudio } from './audio/soundEffects';

import { Atmosphere } from './components/Atmosphere';
import { TopBar } from './components/TopBar';
import { HeroHeader } from './components/HeroHeader';
import { PolaroidCamera } from './components/PolaroidCamera';
import { PrintsGrid } from './components/PrintsGrid';
import { LetterReward } from './components/LetterReward';
import { PolaroidModal } from './components/PolaroidModal';
import { LetterModal } from './components/LetterModal';
import { Toast } from './components/Toast';

const DevBrandFooter = import.meta.env.DEV
  ? lazy(() => import('./components/BrandFooter').then((m) => ({ default: m.BrandFooter })))
  : null;

const DevEditorModal = import.meta.env.DEV
  ? lazy(() => import('./components/EditorModal').then((m) => ({ default: m.EditorModal })))
  : null;

const preloadedImages = new Map<string, Promise<void>>();

function preloadMemoryImage(src?: string): Promise<void> {
  if (!src) return Promise.resolve();
  const cached = preloadedImages.get(src);
  if (cached) return cached;

  const task = new Promise<void>((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.fetchPriority = 'low';
    const done = () => resolve();
    img.onload = () => {
      if (typeof img.decode === 'function') {
        img.decode().catch(() => {}).finally(done);
      } else {
        done();
      }
    };
    img.onerror = () => {
      // Allow retrying on later shutter interaction if initial preload fails
      preloadedImages.delete(src);
      done();
    };
    img.src = src;
  });

  preloadedImages.set(src, task);
  return task;
}

export default function App() {
  const [config, setConfig] = useState<GiftConfig>(DEFAULT_CONFIG);
  const [currentShot, setCurrentShot] = useState<number>(0);
  const [isBusy, setIsBusy] = useState<boolean>(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [printedMemories, setPrintedMemories] = useState<Memory[]>([]);

  // Mechanical and visual FX state
  const [cameraRecoil, setCameraRecoil] = useState<boolean>(false);
  const [isPressed, setIsPressed] = useState<boolean>(false);
  const [flashGlow, setFlashGlow] = useState<boolean>(false);
  const [flashState, setFlashState] = useState<'idle' | 'firing' | 'fading'>('idle');
  const [isEjecting, setIsEjecting] = useState<boolean>(false);
  const [isDeveloped, setIsDeveloped] = useState<boolean>(false);
  const [ejectingMemory, setEjectingMemory] = useState<Memory | null>(null);

  // Modal & Toast state
  const [activeModal, setActiveModal] = useState<ActiveModal>(null);
  const [selectedPrintIndex, setSelectedPrintIndex] = useState<number | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Timer and latest recipient refs
  const toastTimerRef = useRef<number | null>(null);
  const shutterTimersRef = useRef<number[]>([]);
  const recipientRef = useRef<string>(config.recipient);

  useEffect(() => {
    recipientRef.current = config.recipient;
  }, [config.recipient]);

  useEffect(() => {
    const handleFirstTouch = () => {
      warmupAudio();
    };
    window.addEventListener('pointerdown', handleFirstTouch, { once: true, passive: true });

    return () => {
      window.removeEventListener('pointerdown', handleFirstTouch);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      shutterTimersRef.current.forEach((id) => clearTimeout(id));
    };
  }, []);

  // Silently preload and decode unique memory photos during idle time
  useEffect(() => {
    let cancelled = false;
    const uniqueImages = [...new Set(MEMORIES.map((m) => m.image))];

    const runPreload = async () => {
      for (const src of uniqueImages) {
        if (cancelled) return;
        await preloadMemoryImage(src);
      }
    };

    if (typeof window.requestIdleCallback === 'function') {
      const idleId = window.requestIdleCallback(() => {
        void runPreload();
      });
      return () => {
        cancelled = true;
        window.cancelIdleCallback(idleId);
      };
    }

    const timerId = window.setTimeout(() => {
      void runPreload();
    }, 150);
    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
    };
  }, []);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 2400);
  }, []);

  const totalShots = MEMORIES.length;
  const remainingCount = totalShots - currentShot;
  const isRollComplete = totalShots > 0 && currentShot === totalShots;

  // Shutter action
  const handleShutter = useCallback(() => {
    if (isBusy || currentShot >= totalShots) return;

    setIsBusy(true);
    const shotIndex = currentShot;
    const mem = MEMORIES[shotIndex];

    playShutterAndMotorSfx(soundEnabled);

    // Recoil and flash trigger
    setCameraRecoil(true);
    setIsPressed(true);
    setFlashGlow(true);
    setFlashState('firing');

    // Eject card setup
    setEjectingMemory(mem);
    setIsEjecting(true);
    setIsDeveloped(false);

    // Ensure next shot in roll starts preloading while current photo ejects
    void preloadMemoryImage(MEMORIES[shotIndex + 1]?.image);

    // 90ms: Release recoil and flash fading
    const t1 = window.setTimeout(() => {
      setFlashState('fading');
      setFlashGlow(false);
      setCameraRecoil(false);
      setIsPressed(false);
    }, 90);

    // 420ms: Start chemical developing
    const t2 = window.setTimeout(() => {
      setIsDeveloped(true);
    }, 420);

    // 2550ms: Complete ejection and land on desk
    const t3 = window.setTimeout(() => {
      shutterTimersRef.current = [];
      setCurrentShot(shotIndex + 1);
      setPrintedMemories((prev) => [...prev, mem]);
      setIsEjecting(false);
      setIsBusy(false);

      if (shotIndex + 1 === totalShots) {
        showToast(`Roll selesai! Ada surat terlipat untuk ${recipientRef.current}.`);
      }
    }, 2550);

    shutterTimersRef.current = [t1, t2, t3];
  }, [isBusy, currentShot, totalShots, soundEnabled, showToast]);

  // Open photo flip modal
  const handleSelectPrint = useCallback(
    (index: number) => {
      setSelectedPrintIndex(index);
      setActiveModal('polaroid');
      playPaperFlipSfx(soundEnabled);
    },
    [soundEnabled]
  );

  // Open letter modal
  const handleOpenLetter = useCallback(() => {
    setActiveModal('letter');
    playPaperFlipSfx(soundEnabled);
  }, [soundEnabled]);

  const handleOpenEditor = useCallback(() => {
    setActiveModal('editor');
  }, []);

  const handleClosePolaroid = useCallback(() => {
    setActiveModal(null);
    setSelectedPrintIndex(null);
  }, []);

  const handleCloseModal = useCallback(() => {
    setActiveModal(null);
  }, []);

  const handlePlayFlipSound = useCallback(() => {
    playPaperFlipSfx(soundEnabled);
  }, [soundEnabled]);

  // Reload roll
  const handleReloadRoll = useCallback(() => {
    if (isBusy) return;
    setCurrentShot(0);
    setPrintedMemories([]);
    setSelectedPrintIndex(null);
    setIsEjecting(false);
    setIsDeveloped(false);
    setEjectingMemory(null);
    playPaperFlipSfx(soundEnabled);
    showToast('Roll film baru siap dipakai.');
  }, [isBusy, soundEnabled, showToast]);

  // Toggle sound
  const handleToggleSound = useCallback(() => {
    setSoundEnabled((prev) => {
      const next = !prev;
      if (next) {
        playPaperFlipSfx(true);
      }
      return next;
    });
  }, []);

  // Save config from EditorModal
  const handleSaveConfig = useCallback(
    (newConfig: GiftConfig) => {
      setConfig(newConfig);
      setActiveModal(null);
      showToast('Tampilan demo berhasil diperbarui.');
    },
    [showToast]
  );

  return (
    <>
      <Atmosphere flashState={flashState} />

      <main className="stage">
        <TopBar
          soundEnabled={soundEnabled}
          onToggleSound={handleToggleSound}
          onOpenEditor={DevEditorModal ? handleOpenEditor : undefined}
        />

        <HeroHeader recipient={config.recipient} totalCount={totalShots} />

        <section className="desk-center">
          <PolaroidCamera
            stickyNote={config.stickyNote}
            remainingCount={remainingCount}
            currentShot={currentShot}
            isBusy={isBusy}
            isRecoil={cameraRecoil}
            isPressed={isPressed}
            flashGlow={flashGlow}
            isEjecting={isEjecting}
            isDeveloped={isDeveloped}
            ejectingMemory={ejectingMemory}
            onShutterClick={handleShutter}
          />

          <div className="prints-section">
            <PrintsGrid
              prints={printedMemories}
              onSelectPrint={handleSelectPrint}
            />

            <LetterReward
              visible={isRollComplete}
              recipient={config.recipient}
              onOpenLetter={handleOpenLetter}
            />
          </div>

          <div className="bottom-actions">
            {isRollComplete && (
              <button
                type="button"
                className="ghost-btn"
                onClick={handleReloadRoll}
              >
                Masukkan Roll Baru
              </button>
            )}
          </div>
        </section>
      </main>

      {DevBrandFooter && (
        <Suspense fallback={null}>
          <DevBrandFooter onOpenEditor={handleOpenEditor} />
        </Suspense>
      )}

      {activeModal === 'polaroid' && selectedPrintIndex !== null && (
        <PolaroidModal
          memory={MEMORIES[selectedPrintIndex]}
          index={selectedPrintIndex}
          sender={config.sender}
          onClose={handleClosePolaroid}
          onPlayFlipSound={handlePlayFlipSound}
        />
      )}

      {activeModal === 'letter' && (
        <LetterModal
          config={config}
          onClose={handleCloseModal}
        />
      )}

      {DevEditorModal && activeModal === 'editor' && (
        <Suspense fallback={null}>
          <DevEditorModal
            config={config}
            onSave={handleSaveConfig}
            onClose={handleCloseModal}
          />
        </Suspense>
      )}

      <Toast message={toastMessage} />
    </>
  );
}
