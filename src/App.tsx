import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowUp, LogIn, LogOut, Maximize, Minimize, Settings, Volume2, VolumeX } from 'lucide-react';
import {
  detectHardwareCapabilities,
  RoletaCameraMode,
  RoletaQualityMode,
  RoletaViewport,
  RoletaViewportHandle,
} from './three/RoletaViewport';
import { DEFAULT_WHEEL_SLICES, WheelSlice } from './types/roleta';
import { roletaAudio } from './three/roletaAudio';
import { RevealModal } from './components/RevealModal';
import { SettingsModal } from './components/SettingsModal';
import { PubgJoystick } from './components/PubgJoystick';

export default function App() {
  const viewportRef = useRef<RoletaViewportHandle | null>(null);

  const [recommendedQuality] = useState<RoletaQualityMode>(
    () => detectHardwareCapabilities().recommendedQuality
  );
  const [slices, setSlices] = useState<WheelSlice[]>(DEFAULT_WHEEL_SLICES);
  const [winner, setWinner] = useState<WheelSlice | null>(null);
  const [cameraMode, setCameraMode] = useState<RoletaCameraMode>('outside');
  const [qualityMode, setQualityMode] = useState<RoletaQualityMode>(() => recommendedQuality);
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(1.0);
  const [musicMuted, setMusicMuted] = useState(false);
  const [lookSensitivity, setLookSensitivity] = useState(1.0);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [removeSortedItem, setRemoveSortedItem] = useState(false);
  const [isPointerLocked, setIsPointerLocked] = useState(false);
  const [isDomeTransitioning, setIsDomeTransitioning] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(() => {
    if (typeof document === 'undefined') return false;
    const doc = document as unknown as { fullscreenElement?: Element; webkitFullscreenElement?: Element };
    return Boolean(doc.fullscreenElement || doc.webkitFullscreenElement);
  });
  const wasPointerLockedRef = useRef(false);
  const cameraModeRef = useRef(cameraMode);
  const settingsOpenRef = useRef(settingsOpen);
  cameraModeRef.current = cameraMode;
  settingsOpenRef.current = settingsOpen;

  const isMobileDevice = () => {
    if (typeof window === 'undefined') return false;
    return (
      'ontouchstart' in window ||
      navigator.maxTouchPoints > 0 ||
      /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) ||
      window.innerWidth < 900
    );
  };

  const [isMobile, setIsMobile] = useState(isMobileDevice);
  const [isCompactHeight, setIsCompactHeight] = useState(
    () => typeof window !== 'undefined' && window.innerHeight < 440
  );
  const [isViewportPortrait, setIsViewportPortrait] = useState(
    () => typeof window !== 'undefined' && window.innerHeight > window.innerWidth
  );
  const [dismissedPortraitNotice, setDismissedPortraitNotice] = useState(false);
  const isPortrait = isMobile && isViewportPortrait && !dismissedPortraitNotice;

  useEffect(() => {
    const checkViewport = () => {
      setIsMobile(isMobileDevice());
      setIsCompactHeight(window.innerHeight < 440);
      setIsViewportPortrait(window.innerHeight > window.innerWidth);
    };
    window.addEventListener('resize', checkViewport);
    window.addEventListener('orientationchange', checkViewport);
    return () => {
      window.removeEventListener('resize', checkViewport);
      window.removeEventListener('orientationchange', checkViewport);
    };
  }, []);

  const handleSpin = useCallback(() => {
    setWinner(null);
    viewportRef.current?.spin();
  }, []);

  const handleSpinStart = useCallback(() => {
    setWinner(null);
  }, []);

  const handleSpinComplete = useCallback((result: WheelSlice) => {
    setWinner(result);
    if (removeSortedItem && slices.length > 2) {
      setSlices((prev) => prev.filter((s) => s.id !== result.id));
    }
  }, [removeSortedItem, slices.length]);

  const canCaptureDesktopPointer = useCallback(() => {
    if (typeof window === 'undefined') return false;
    return !isMobile || Boolean(window.matchMedia?.('(pointer: fine)').matches);
  }, [isMobile]);

  const handleCloseSettings = useCallback(() => {
    setSettingsOpen(false);
    settingsOpenRef.current = false;
    if (!isPortrait && cameraModeRef.current === 'firstPerson') {
      (document.activeElement as HTMLElement | null)?.blur?.();
      viewportRef.current?.setUiBlocked(false);
      viewportRef.current?.enterFirstPerson(canCaptureDesktopPointer());
    }
  }, [canCaptureDesktopPointer, isPortrait]);

  const handleToggleDomeView = useCallback(() => {
    roletaAudio.playUiClick();
    const nextMode: RoletaCameraMode =
      cameraModeRef.current === 'outside' ? 'firstPerson' : 'outside';
    cameraModeRef.current = nextMode;

    if (nextMode === 'outside') {
      if (document.pointerLockElement) {
        document.exitPointerLock?.();
      }
      setCameraMode('outside');
      return;
    }

    setWinner(null);
    (document.activeElement as HTMLElement | null)?.blur?.();
    if (!settingsOpenRef.current && !isPortrait) {
      viewportRef.current?.setUiBlocked(false);
      viewportRef.current?.enterFirstPerson(canCaptureDesktopPointer());
    }
    setCameraMode('firstPerson');
  }, [canCaptureDesktopPointer, isPortrait]);

  const handleShakeGlobe = useCallback(() => {
    roletaAudio.unlock();
    const motionEventCtor =
      typeof window !== 'undefined'
        ? (window.DeviceMotionEvent as unknown as { requestPermission?: () => Promise<string> })
        : undefined;
    if (motionEventCtor && typeof motionEventCtor.requestPermission === 'function') {
      motionEventCtor.requestPermission().catch(() => {});
    }
    viewportRef.current?.shakeGlobe(1.05);
  }, []);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      roletaAudio.setMuted(next);
      if (!next) {
        if (volume <= 0.001) {
          setVolume(0.5);
          roletaAudio.setMasterVolume(0.5);
        }
        roletaAudio.unlock();
      }
      return next;
    });
  }, [volume]);

  const handleChangeVolume = useCallback((nextVolume: number) => {
    const clamped = Math.max(0, Math.min(1, nextVolume));
    setVolume(clamped);
    roletaAudio.setMasterVolume(clamped);
    if (clamped <= 0.001) {
      setMuted(true);
      roletaAudio.setMuted(true);
    } else {
      setMuted(false);
      roletaAudio.setMuted(false);
      roletaAudio.unlock();
    }
  }, []);

  const handleToggleMusic = useCallback((muteState?: boolean) => {
    setMusicMuted((prev) => {
      const next = typeof muteState === 'boolean' ? muteState : !prev;
      roletaAudio.setMusicMuted(next);
      if (!next) {
        roletaAudio.unlock();
      }
      return next;
    });
  }, []);

  const handlePointerLockChange = useCallback((locked: boolean) => {
    setIsPointerLocked(locked);
    wasPointerLockedRef.current = locked;
  }, []);

  const handleToggleFullscreen = useCallback(() => {
    roletaAudio.playUiClick();
    const doc = document as unknown as {
      fullscreenElement?: Element;
      webkitFullscreenElement?: Element;
      exitFullscreen?: () => Promise<void>;
      webkitExitFullscreen?: () => Promise<void>;
    };
    const elem = document.documentElement as unknown as {
      requestFullscreen?: () => Promise<void>;
      webkitRequestFullscreen?: () => Promise<void>;
    };

    const isCurrentlyFullscreen = Boolean(doc.fullscreenElement || doc.webkitFullscreenElement);

    if (isCurrentlyFullscreen) {
      if (doc.exitFullscreen) {
        doc.exitFullscreen().catch(() => {});
      } else if (doc.webkitExitFullscreen) {
        doc.webkitExitFullscreen().catch(() => {});
      }
    } else {
      if (elem.requestFullscreen) {
        elem.requestFullscreen().catch(() => {});
      } else if (elem.webkitRequestFullscreen) {
        elem.webkitRequestFullscreen().catch(() => {});
      }
    }
  }, []);

  useEffect(() => {
    const updateFullscreenState = () => {
      const doc = document as unknown as {
        fullscreenElement?: Element;
        webkitFullscreenElement?: Element;
      };
      setIsFullscreen(Boolean(doc.fullscreenElement || doc.webkitFullscreenElement));
    };
    document.addEventListener('fullscreenchange', updateFullscreenState);
    document.addEventListener('webkitfullscreenchange', updateFullscreenState);
    return () => {
      document.removeEventListener('fullscreenchange', updateFullscreenState);
      document.removeEventListener('webkitfullscreenchange', updateFullscreenState);
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (settingsOpen) {
          handleCloseSettings();
          return;
        }
        if (winner) {
          setWinner(null);
          return;
        }
        // If pointer was already unlocked or outside, toggle settings modal
        if (!document.pointerLockElement) {
          setSettingsOpen(true);
        }
        return;
      }

      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      // Toggle fullscreen with shortcut 'E'
      if (e.code === 'KeyE' || e.key === 'e' || e.key === 'E') {
        e.preventDefault();
        if (!e.repeat) {
          handleToggleFullscreen();
        }
        return;
      }

      if (settingsOpen || isPortrait || (winner && cameraMode === 'outside')) {
        if (e.code === 'Space') {
          e.preventDefault();
        }
        if (winner && !settingsOpen && !isPortrait && e.key === 'Enter') {
          setWinner(null);
        }
        return;
      }

      if (e.code === 'KeyQ' || e.key === 'q' || e.key === 'Q') {
        e.preventDefault();
        if (!e.repeat) {
          handleToggleDomeView();
        }
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        if (cameraMode === 'outside') {
          handleShakeGlobe();
        }
      } else if (e.code === 'KeyB' && cameraMode === 'outside') {
        e.preventDefault();
        handleShakeGlobe();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [cameraMode, handleCloseSettings, handleShakeGlobe, handleToggleDomeView, handleToggleFullscreen, isPortrait, settingsOpen, winner]);

  useEffect(() => {
    if (cameraMode !== 'outside' || typeof window === 'undefined' || !('DeviceMotionEvent' in window)) {
      return;
    }
    let lastTrigger = 0;
    const onMotion = (e: DeviceMotionEvent) => {
      const acc = e.accelerationIncludingGravity ?? e.acceleration;
      if (!acc) return;
      const mag = Math.hypot(acc.x ?? 0, acc.y ?? 0, acc.z ?? 0);
      const now = performance.now();
      if (mag > 22 && now - lastTrigger > 420) {
        lastTrigger = now;
        handleShakeGlobe();
      }
    };
    window.addEventListener('devicemotion', onMotion);
    return () => window.removeEventListener('devicemotion', onMotion);
  }, [cameraMode, handleShakeGlobe]);

  return (
    <div className="relative h-[100dvh] w-screen overflow-hidden bg-[#06151c] text-slate-100 select-none">
      {/* Full-viewport 3D Christmas Wheel Diorama */}
      <RoletaViewport
        ref={viewportRef}
        slices={slices}
        winner={winner}
        cameraMode={cameraMode}
        qualityMode={qualityMode}
        lookSensitivity={lookSensitivity}
        uiBlocked={settingsOpen || isPortrait}
        onSpinStart={handleSpinStart}
        onSpinComplete={handleSpinComplete}
        onHubClick={() => {
          setWinner(null);
          handleSpin();
        }}
        onDismissReveal={() => setWinner(null)}
        onPointerLockChange={handlePointerLockChange}
        onTransitionChange={setIsDomeTransitioning}
      />

      {/* Mobile Landscape Recommendation Overlay */}
      {isPortrait && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/92 p-6 select-none">
          <div className="max-w-md text-center rounded-2xl border border-amber-400/40 bg-[#0a1b24] p-6 shadow-2xl">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-[#7c1616] text-amber-300 border border-amber-400/50">
              <span className="text-2xl">📱↔️</span>
            </div>
            <h2 className="text-xl font-bold text-white mb-2">Modo Paisagem Recomendado</h2>
            <p className="text-sm text-slate-300 mb-6">
              Para uma experiência ideal no celular, vire o aparelho para a horizontal (modo paisagem). Assim você terá espaço perfeito para a vila 3D e os controles!
            </p>
            <button
              type="button"
              onClick={() => setDismissedPortraitNotice(true)}
              className="w-full rounded-xl bg-gradient-to-r from-[#7c1616] to-[#991b1b] py-3 text-sm font-semibold text-amber-100 shadow-lg border border-amber-400/40 hover:brightness-110 transition-all"
            >
              Continuar Assim Mesmo
            </button>
          </div>
        </div>
      )}

      {/* Mobile On-Screen PUBG-Style First-Person Controls */}
      {isMobile && cameraMode === 'firstPerson' && !isDomeTransitioning && !settingsOpen && !isPortrait && (
        <>
          {/* Bottom-Left Analog Virtual Joystick */}
          <div className="pointer-events-auto fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-[max(1.1rem,env(safe-area-inset-left))] z-20 select-none touch-none">
            <PubgJoystick
              compact={isCompactHeight}
              onChange={(x, y) => viewportRef.current?.setFirstPersonMoveStick(x, y)}
            />
          </div>

          {/* Bottom-Right Thumb Arc: Jump + Snowball Throw */}
          <div className="pointer-events-none fixed bottom-[max(1.1rem,env(safe-area-inset-bottom))] right-[max(1.25rem,env(safe-area-inset-right))] z-20 select-none">
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                roletaAudio.unlock();
                viewportRef.current?.triggerFirstPersonJump();
              }}
              className={`pointer-events-auto absolute flex items-center justify-center rounded-full border border-white/40 bg-[#091821]/75 text-amber-100 shadow-lg active:scale-95 active:border-amber-300 active:bg-[#7c1616]/90 transition-transform touch-none ${
                isCompactHeight ? '-top-16 -left-12 h-12 w-12' : '-top-20 -left-14 h-14 w-14'
              }`}
              title="Pular"
              aria-label="Pular"
            >
              <ArrowUp className={isCompactHeight ? 'h-5 w-5' : 'h-6 w-6'} />
            </button>

            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                roletaAudio.unlock();
                viewportRef.current?.triggerFirstPersonThrow();
              }}
              className={`pointer-events-auto flex items-center justify-center rounded-full border-2 border-amber-300 bg-gradient-to-br from-[#7c1616] to-[#991b1b] shadow-xl active:scale-95 transition-transform touch-none ${
                isCompactHeight ? 'h-14 w-14 text-xl' : 'h-16 w-16 text-2xl'
              }`}
              title="Jogar Bola de Neve"
              aria-label="Jogar Bola de Neve"
            >
              ❄️
            </button>
          </div>
        </>
      )}

      {/* High-Contrast Festive Crosshair & Reticle (Only when controlling with locked mouse or on mobile) */}
      {cameraMode === 'firstPerson' && !isDomeTransitioning && !settingsOpen && (isMobile || isPointerLocked) && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-10 flex items-center justify-center"
        >
          <svg
            viewBox="0 0 44 44"
            className="h-11 w-11 drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)]"
            fill="none"
          >
            {/* Dark outer contour for instant legibility on bright snow & golden lights */}
            <circle
              cx="22"
              cy="22"
              r="13"
              stroke="#090d16"
              strokeOpacity="0.88"
              strokeWidth="3.4"
            />
            <path
              d="M22 3.5V10.5 M22 33.5V40.5 M3.5 22H10.5 M33.5 22H40.5"
              stroke="#090d16"
              strokeOpacity="0.92"
              strokeWidth="4"
              strokeLinecap="round"
            />
            <circle cx="22" cy="22" r="3.2" fill="#090d16" fillOpacity="0.92" />

            {/* Bright festive gold & ivory core */}
            <circle
              cx="22"
              cy="22"
              r="13"
              stroke="#fde047"
              strokeOpacity="0.95"
              strokeWidth="1.6"
            />
            <path
              d="M22 3.5V10.5 M22 33.5V40.5 M3.5 22H10.5 M33.5 22H40.5"
              stroke="#fffbeb"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <circle cx="22" cy="22" r="1.9" fill="#fde047" />
            <circle cx="22" cy="22" r="0.95" fill="#ffffff" />
          </svg>
        </div>
      )}

      {/* Desktop Click-To-Control Banner (Shown before first click or when mouse is released with Esc) */}
      {!isMobile && cameraMode === 'firstPerson' && !isDomeTransitioning && !isPointerLocked && !settingsOpen && !winner && (
        <div className="pointer-events-none fixed inset-x-0 bottom-8 z-30 flex justify-center px-4">
          <button
            type="button"
            onClick={() => viewportRef.current?.requestPointerLock()}
            className="pointer-events-auto flex items-center gap-3 rounded-full border-2 border-amber-300 bg-gradient-to-r from-[#0b2432]/95 via-[#0c2a3b]/95 to-[#0b2432]/95 px-6 py-3 text-xs sm:text-sm font-bold text-white shadow-[0_8px_30px_rgba(0,0,0,0.8),0_0_20px_rgba(245,158,11,0.3)] transition-transform hover:scale-105 active:scale-95 cursor-pointer"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-amber-400 text-slate-900 font-extrabold text-xs shadow">
              🖱️
            </span>
            <span>Clique na tela para controlar a câmera e o personagem</span>
            <kbd className="hidden sm:inline-block rounded border border-amber-300/40 bg-[#06141c] px-2 py-0.5 font-mono text-[11px] text-amber-200">
              Esc para liberar o mouse
            </kbd>
          </button>
        </div>
      )}

      {/* Minimal Top Bar */}
      <header className="pointer-events-none fixed inset-x-0 top-0 z-10 flex items-center justify-end gap-4 px-[max(0.75rem,env(safe-area-inset-right))] pt-[max(0.75rem,env(safe-area-inset-top))] sm:px-6 sm:pt-4">
        <div className="pointer-events-auto flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleToggleDomeView}
            title={cameraMode === 'outside' ? 'Entrar no domo (Q)' : 'Sair do domo e ver de fora (Q)'}
            aria-label={cameraMode === 'outside' ? 'Entrar no domo (Q)' : 'Sair do domo e ver de fora (Q)'}
            className="flex h-9 sm:h-10 items-center gap-1.5 sm:gap-2 rounded-full border-2 border-amber-400/60 bg-[#7c1616] px-3 sm:px-4 text-xs sm:text-sm font-bold text-white shadow-lg transition-colors hover:bg-[#991b1b] focus-visible:outline-2 focus-visible:outline-amber-400"
          >
            {cameraMode === 'outside' ? (
              <>
                <LogIn className="h-4 w-4 text-amber-300" />
                <span>Entrar no Domo</span>
                <kbd className="hidden sm:inline-block rounded border border-amber-300/50 bg-[#520f13] px-1.5 py-0.5 font-mono text-[10px] text-amber-200">
                  Q
                </kbd>
              </>
            ) : (
              <>
                <LogOut className="h-4 w-4 text-amber-300" />
                <span>Sair do Domo</span>
                <kbd className="hidden sm:inline-block rounded border border-amber-300/50 bg-[#520f13] px-1.5 py-0.5 font-mono text-[10px] text-amber-200">
                  Q
                </kbd>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleToggleMute}
            aria-label={muted ? 'Ativar som' : 'Silenciar som'}
            title={muted ? 'Ativar som' : 'Silenciar som'}
            className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-full border border-amber-400/50 bg-[#7c1616] text-amber-100 shadow-lg transition-colors hover:bg-[#991b1b] focus-visible:outline-2 focus-visible:outline-amber-400"
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={handleToggleFullscreen}
            aria-label={isFullscreen ? 'Sair da tela cheia (E)' : 'Tela cheia (E)'}
            title={isFullscreen ? 'Sair da tela cheia (E)' : 'Tela cheia (E)'}
            className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-full border border-amber-400/50 bg-[#7c1616] text-amber-100 shadow-lg transition-colors hover:bg-[#991b1b] focus-visible:outline-2 focus-visible:outline-amber-400"
          >
            {isFullscreen ? <Minimize className="h-4 w-4" /> : <Maximize className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            aria-label="Abrir configurações"
            title="Configurações"
            className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-full border border-amber-400/50 bg-[#7c1616] text-amber-100 shadow-lg transition-colors hover:bg-[#991b1b] focus-visible:outline-2 focus-visible:outline-amber-400"
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Result Reveal Modal */}
      <RevealModal
        winner={winner}
        onClose={() => setWinner(null)}
        onSpinAgain={handleSpin}
      />

      {/* Settings Menu (Itens da Roleta) */}
      <SettingsModal
        open={settingsOpen}
        cameraMode={cameraMode}
        onToggleDomeView={handleToggleDomeView}
        qualityMode={qualityMode}
        recommendedQuality={recommendedQuality}
        onChangeQualityMode={setQualityMode}
        volume={volume}
        muted={muted}
        onChangeVolume={handleChangeVolume}
        lookSensitivity={lookSensitivity}
        onChangeLookSensitivity={setLookSensitivity}
        musicMuted={musicMuted}
        onToggleMusic={handleToggleMusic}
        isFullscreen={isFullscreen}
        onToggleFullscreen={handleToggleFullscreen}
        slices={slices}
        removeSortedItem={removeSortedItem}
        onClose={handleCloseSettings}
        onUpdateSlices={setSlices}
        onRestoreDefaults={() => setSlices(DEFAULT_WHEEL_SLICES)}
        onToggleRemoveSortedItem={setRemoveSortedItem}
      />
    </div>
  );
}
