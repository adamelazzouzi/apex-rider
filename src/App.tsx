import { useCallback, useEffect, useRef, useState } from 'react';
import { GameEngine } from './game/core/gameEngine';
import type { HudSnapshot } from './game/core/types';
import type { TouchControlState } from './game/input/inputManager';
import { RaceHud } from './ui/hud/RaceHud';
import { TouchControls } from './ui/hud/TouchControls';
import { PauseModal } from './ui/screens/PauseModal';
import { ResultsScreen } from './ui/screens/ResultsScreen';
import { RotateOverlay } from './ui/screens/RotateOverlay';
import { TitleScreen } from './ui/screens/TitleScreen';
import { WebGLFallback } from './ui/screens/WebGLFallback';

function checkIsTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(pointer: coarse)').matches ||
    'ontouchstart' in window ||
    navigator.maxTouchPoints > 0
  );
}

function checkIsPortraitBlocked(): boolean {
  if (typeof window === 'undefined') return false;
  return window.innerHeight > window.innerWidth && window.innerWidth < 900;
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [webglError, setWebglError] = useState(false);
  const [isTouch, setIsTouch] = useState<boolean>(() => checkIsTouchDevice());
  const [isPortrait, setIsPortrait] = useState<boolean>(() => checkIsPortraitBlocked());
  const [initAttempt, setInitAttempt] = useState(0);

  // Sync orientation & touch detection cleanly
  useEffect(() => {
    const updateDeviceFlags = (): void => {
      const portrait = checkIsPortraitBlocked();
      setIsPortrait(portrait);
      setIsTouch(checkIsTouchDevice());
      engineRef.current?.setPortraitBlocked(portrait);
    };
    updateDeviceFlags();
    window.addEventListener('resize', updateDeviceFlags);
    window.addEventListener('orientationchange', updateDeviceFlags);
    return () => {
      window.removeEventListener('resize', updateDeviceFlags);
      window.removeEventListener('orientationchange', updateDeviceFlags);
    };
  }, []);

  // Mount GameEngine once outside React HUD re-renders
  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    setWebglError(false);

    const engine = new GameEngine(mount, {
      onHudUpdate: (snapshot) => setHud(snapshot),
      onWebGLError: () => setWebglError(true),
    });
    engineRef.current = engine;

    const autostart = new URLSearchParams(window.location.search).get('autostart') === '1';
    const portraitNow = checkIsPortraitBlocked();
    engine.setPortraitBlocked(portraitNow);
    engine.init(autostart && !portraitNow);

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [initAttempt]);

  const handleStart = useCallback(() => engineRef.current?.startRace(), []);
  const handlePause = useCallback(() => engineRef.current?.pauseRace(), []);
  const handleResume = useCallback(() => engineRef.current?.resumeRace(), []);
  const handleExit = useCallback(() => engineRef.current?.exitToTitle(), []);
  const handleTouch = useCallback((control: keyof TouchControlState, active: boolean) => {
    engineRef.current?.setTouchControl(control, active);
  }, []);

  return (
    <main className="relative w-full h-full overflow-hidden" style={{ backgroundColor: 'var(--bg-main)' }}>
      {/* Dedicated isolated WebGL canvas container */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {webglError && <WebGLFallback onRetry={() => setInitAttempt((n) => n + 1)} />}

      {!webglError && isPortrait && <RotateOverlay />}

      {!webglError && !isPortrait && hud?.screen === 'title' && (
        <TitleScreen onStart={handleStart} />
      )}

      {!webglError && !isPortrait && hud?.screen === 'playing' && (
        <>
          <RaceHud hud={hud} isTouch={isTouch} onPause={handlePause} />
          {isTouch && <TouchControls onControlChange={handleTouch} />}
        </>
      )}

      {!webglError && !isPortrait && hud?.screen === 'paused' && (
        <PauseModal
          onResume={handleResume}
          onRestart={handleStart}
          onExit={handleExit}
        />
      )}

      {!webglError && !isPortrait && hud?.screen === 'results' && hud.results && (
        <ResultsScreen
          results={hud.results}
          onRetry={handleStart}
          onHome={handleExit}
        />
      )}
    </main>
  );
}
