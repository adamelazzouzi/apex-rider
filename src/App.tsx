import { useCallback, useEffect, useRef, useState } from 'react';
import type { RaceOutcomeSummary } from './data/seasonTypes';
import { GameEngine } from './game/core/gameEngine';
import type { GameSettings, HudSnapshot, RaceResultsSnapshot } from './game/core/types';
import type { TouchControlState } from './game/input/inputManager';
import {
  applyRaceResultToCampaign,
  getCompletedCount,
  loadCampaign,
  resetCampaignProgress,
  saveCampaign,
} from './storage/campaignStorage';
import { loadSettings, saveSettings } from './storage/settingsStorage';
import { GrandFinalIntro } from './ui/components/GrandFinalIntro';
import { TestModeOverlay } from './ui/components/TestModeOverlay';
import { RaceHud } from './ui/hud/RaceHud';
import { TouchControls } from './ui/hud/TouchControls';
import { BriefingScreen } from './ui/screens/BriefingScreen';
import { CalendarScreen } from './ui/screens/CalendarScreen';
import { CircuitErrorScreen } from './ui/screens/CircuitErrorScreen';
import { CreditsScreen } from './ui/screens/CreditsScreen';
import { GarageScreen } from './ui/screens/GarageScreen';
import { LoadingOverlay } from './ui/screens/LoadingOverlay';
import { PaddockScreen } from './ui/screens/PaddockScreen';
import { PauseModal } from './ui/screens/PauseModal';
import { ResultsScreen } from './ui/screens/ResultsScreen';
import { RotateOverlay } from './ui/screens/RotateOverlay';
import { SettingsModal } from './ui/screens/SettingsModal';
import { TitleScreen } from './ui/screens/TitleScreen';
import { WebGLFallback } from './ui/screens/WebGLFallback';

const isTouchDevice = (): boolean =>
  typeof window !== 'undefined' &&
  (window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window || navigator.maxTouchPoints > 0);
const isPortraitBlocked = (): boolean =>
  typeof window !== 'undefined' && window.innerHeight > window.innerWidth && window.innerWidth < 900;

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const testModeRef = useRef(false);

  const [initialSettings] = useState(() => loadSettings());
  const [initialCampaign] = useState(() => loadCampaign());
  const campaignRef = useRef(initialCampaign.campaign);

  const [settings, setSettings] = useState<GameSettings>(initialSettings.settings);
  const [campaign, setCampaign] = useState(initialCampaign.campaign);
  const [storageWarning, setStorageWarning] = useState<boolean>(
    initialSettings.warning || initialCampaign.warning,
  );

  const [testMode, setTestMode] = useState(false);
  const [garageReturnScreen, setGarageReturnScreen] = useState<'title' | 'paddock'>('title');
  const [selectedEventId, setSelectedEventId] = useState(1);
  const [lastSummary, setLastSummary] = useState<RaceOutcomeSummary | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [webglError, setWebglError] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [ready, setReady] = useState(false);
  const [isTouch, setIsTouch] = useState<boolean>(isTouchDevice);
  const [isPortrait, setIsPortrait] = useState<boolean>(isPortraitBlocked);
  const [initAttempt, setInitAttempt] = useState(0);

  useEffect(() => {
    testModeRef.current = testMode;
  }, [testMode]);

  useEffect(() => {
    campaignRef.current = campaign;
  }, [campaign]);

  const applySettings = useCallback((next: GameSettings) => {
    setSettings(next);
    if (!testModeRef.current && !saveSettings(next)) setStorageWarning(true);
    engineRef.current?.updateSettings(next);
  }, []);

  const handleRaceFinished = useCallback((eventId: number, results: RaceResultsSnapshot) => {
    const { nextCampaign, summary } = applyRaceResultToCampaign(campaignRef.current, eventId, results);
    setLastSummary(summary);
    if (!testModeRef.current) {
      campaignRef.current = nextCampaign;
      setCampaign(nextCampaign);
      if (!saveCampaign(nextCampaign)) setStorageWarning(true);
    }
  }, []);

  useEffect(() => {
    engineRef.current?.setSettingsOpen(settingsOpen);
    if (!settingsOpen) return;
    const onKey = (e: KeyboardEvent): void => {
      if (e.code === 'Escape') setSettingsOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [settingsOpen]);

  useEffect(() => {
    const updateDeviceFlags = (): void => {
      const portrait = isPortraitBlocked();
      setIsPortrait(portrait);
      setIsTouch(isTouchDevice());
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

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    setWebglError(false);
    setContextLost(false);
    setReady(false);

    const engine = new GameEngine(
      mount,
      {
        onHudUpdate: (snapshot) => setHud(snapshot),
        onWebGLError: () => {
          setWebglError(true);
          setReady(true);
        },
        onContextLost: () => setContextLost(true),
        onContextRestored: () => setContextLost(false),
        onReady: () => setReady(true),
        onCameraToggle: (nextCamera) => {
          setSettings((prev) => {
            const updated = { ...prev, cameraMode: nextCamera };
            if (!testModeRef.current && !saveSettings(updated)) setStorageWarning(true);
            return updated;
          });
        },
        onRaceFinished: handleRaceFinished,
        onCircuitError: () => setSettingsOpen(false),
      },
      initialSettings.settings,
    );
    engineRef.current = engine;

    const params = new URLSearchParams(window.location.search);
    const autostart = params.get('autostart') === '1';
    const startEvt = Math.max(1, Math.min(10, Number(params.get('event')) || 1));
    setSelectedEventId(startEvt);
    const portraitNow = isPortraitBlocked();
    engine.setPortraitBlocked(portraitNow);
    engine.init(autostart && !portraitNow, startEvt);

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [initAttempt, initialSettings.settings, handleRaceFinished]);

  const goStudio = useCallback((screen: 'title' | 'paddock' | 'calendar' | 'briefing' | 'garage' | 'credits') => {
    setSettingsOpen(false);
    engineRef.current?.enterStudio(screen);
  }, []);

  const openBriefing = useCallback((eventId: number) => {
    setSelectedEventId(eventId);
    setSettingsOpen(false);
    engineRef.current?.enterStudio('briefing');
  }, []);

  const startRace = useCallback((eventId: number) => {
    setSelectedEventId(eventId);
    setLastSummary(null);
    setSettingsOpen(false);
    engineRef.current?.startEvent(eventId);
  }, []);

  const handleResetProgress = useCallback(() => {
    const { campaign: fresh, saved } = resetCampaignProgress();
    setCampaign(fresh);
    setLastSummary(null);
    if (!saved) setStorageWarning(true);
  }, []);

  const handleExitTestMode = useCallback(() => {
    setTestMode(false);
    const reloaded = loadCampaign();
    setCampaign(reloaded.campaign);
  }, []);

  const handleTouch = useCallback((control: keyof TouchControlState, active: boolean) => {
    engineRef.current?.setTouchControl(control, active);
  }, []);

  const screen = hud?.screen ?? 'title';
  const hasProgress = campaign.started || getCompletedCount(campaign) > 0;

  return (
    <main className="relative w-full h-full overflow-hidden" style={{ backgroundColor: 'var(--bg-main)' }}>
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {testMode && !webglError && !isPortrait && (
        <TestModeOverlay
          fps={hud?.fps ?? 0}
          isRacing={screen === 'playing'}
          onFinishAtRank={(rank) => engineRef.current?.forceFinishForTest(rank)}
        />
      )}

      {!ready && !webglError && <LoadingOverlay />}
      {webglError && <WebGLFallback onRetry={() => setInitAttempt((n) => n + 1)} />}
      {!webglError && contextLost && (
        <WebGLFallback contextLost onRetry={() => setInitAttempt((n) => n + 1)} />
      )}
      {!webglError && !contextLost && isPortrait && <RotateOverlay />}

      {!webglError && !isPortrait && screen === 'title' && !settingsOpen && (
        <TitleScreen
          hasProgress={hasProgress}
          storageWarning={storageWarning}
          onEnterPaddock={() => goStudio('paddock')}
          onOpenGarage={() => {
            setGarageReturnScreen('title');
            goStudio('garage');
          }}
          onOpenSettings={() => setSettingsOpen(true)}
          onOpenCredits={() => goStudio('credits')}
        />
      )}

      {!webglError && !isPortrait && screen === 'paddock' && !settingsOpen && (
        <PaddockScreen
          campaign={campaign}
          testMode={testMode}
          storageWarning={storageWarning}
          onSelectEventBriefing={openBriefing}
          onOpenCalendar={() => goStudio('calendar')}
          onOpenGarage={() => {
            setGarageReturnScreen('paddock');
            goStudio('garage');
          }}
          onOpenSettings={() => setSettingsOpen(true)}
          onHome={() => goStudio('title')}
        />
      )}

      {!webglError && !isPortrait && screen === 'calendar' && !settingsOpen && (
        <CalendarScreen
          campaign={campaign}
          testMode={testMode}
          onSelectEvent={openBriefing}
          onBack={() => goStudio('paddock')}
        />
      )}

      {!webglError && !isPortrait && screen === 'briefing' && !settingsOpen && (
        <BriefingScreen
          eventId={selectedEventId}
          settings={settings}
          onStart={() => startRace(selectedEventId)}
          onBack={() => goStudio('paddock')}
        />
      )}

      {!webglError && !isPortrait && screen === 'garage' && !settingsOpen && (
        <GarageScreen
          settings={settings}
          onChangeSettings={applySettings}
          onBack={() => goStudio(garageReturnScreen)}
        />
      )}

      {!webglError && !isPortrait && screen === 'credits' && !settingsOpen && (
        <CreditsScreen
          testMode={testMode}
          onEnableTestMode={() => setTestMode(true)}
          onExitTestMode={handleExitTestMode}
          onBack={() => goStudio('title')}
        />
      )}

      {!webglError && !isPortrait && screen === 'circuit-error' && (
        <CircuitErrorScreen
          onRetry={() => startRace(selectedEventId)}
          onBackToPaddock={() => goStudio('paddock')}
        />
      )}

      {!webglError && !isPortrait && screen === 'playing' && hud && (
        hud.introActive ? (
          <GrandFinalIntro
            eventName={hud.eventName}
            progress={hud.introProgress}
            onSkip={() => engineRef.current?.skipIntro()}
          />
        ) : (
          <>
            <RaceHud hud={hud} isTouch={isTouch} onPause={() => engineRef.current?.pauseRace()} />
            {isTouch && (
              <TouchControls
                invertPedals={settings.invertTouchPedals}
                buttonSize={settings.touchButtonSize}
                onControlChange={handleTouch}
              />
            )}
          </>
        )
      )}

      {!webglError && !isPortrait && screen === 'paused' && !settingsOpen && (
        <PauseModal
          cameraMode={settings.cameraMode}
          onResume={() => engineRef.current?.resumeRace()}
          onToggleCamera={() => engineRef.current?.toggleCamera()}
          onOpenSettings={() => setSettingsOpen(true)}
          onRestart={() => startRace(hud?.eventId ?? selectedEventId)}
          onExit={() => goStudio('paddock')}
        />
      )}

      {!webglError && !isPortrait && settingsOpen && (
        <SettingsModal
          settings={settings}
          inPause={screen === 'paused'}
          canResetProgress={!testMode && screen !== 'playing' && screen !== 'paused'}
          onChange={applySettings}
          onResetProgress={handleResetProgress}
          onClose={() => setSettingsOpen(false)}
        />
      )}

      {!webglError && !isPortrait && screen === 'results' && hud?.results && (
        <ResultsScreen
          eventId={hud.eventId}
          results={hud.results}
          summary={lastSummary}
          testMode={testMode}
          onNextRace={(nextId) => openBriefing(nextId)}
          onRetry={() => startRace(hud.eventId)}
          onPaddock={() => goStudio('paddock')}
        />
      )}
    </main>
  );
}
