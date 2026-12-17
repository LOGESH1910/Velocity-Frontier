import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { WebGLCanvas } from '../components/WebGLCanvas';
import { GameManager, GameSnapshot } from '../game/core/GameManager';
import { WeatherPresetId } from '../game/core/types';
import { WEATHER_CATALOG } from '../game/rendering/GraphicsQualityManager';
import { getWorldById } from '../game/tracks/worldCatalog';
import { RaceHud } from '../ui/hud/RaceHud';
import { MainMenu } from '../ui/menus/MainMenu';
import { ActivitiesScreen } from '../ui/screens/ActivitiesScreen';
import { CareerProfileScreen } from '../ui/screens/CareerProfileScreen';
import { CollectionScreen } from '../ui/screens/CollectionScreen';
import { DestinationSelectScreen } from '../ui/screens/DestinationSelectScreen';
import { GaragePreviewScreen } from '../ui/screens/GaragePreviewScreen';
import { LoadingScreen } from '../ui/screens/LoadingScreen';
import { MultiplayerScreen } from '../ui/screens/MultiplayerScreen';
import { SettingsScreen } from '../ui/screens/SettingsScreen';

export function App() {
  const [gameManager] = useState(() => new GameManager());
  const [snap, setSnap] = useState<GameSnapshot>(() => gameManager.getSnapshot());
  const [hudData, setHudData] = useState(() => ({
    telemetry: gameManager.getSnapshot().raceTelemetry,
    result: gameManager.getSnapshot().raceResult,
    activityResult: gameManager.getSnapshot().activityResult,
  }));

  useEffect(() => {
    setSnap(gameManager.getSnapshot());
    const unsubState = gameManager.events.on('stateChanged', (next) => {
      setSnap(next);
      setHudData({
        telemetry: next.raceTelemetry,
        result: next.raceResult,
        activityResult: next.activityResult,
      });
    });
    const unsubHud = gameManager.events.on('hudUpdated', (nextHud) => {
      setHudData(nextHud);
    });
    const onKeyDown = (e: KeyboardEvent) => {
      const current = gameManager.getSnapshot();
      if (e.key === 'Escape') {
        if (current.gameState === 'title' && current.screen !== 'main') {
          gameManager.setScreen('main');
        } else if (current.gameState === 'playing') {
          gameManager.pauseRace();
        } else if (current.gameState === 'paused') {
          gameManager.resumeRace();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      unsubState();
      unsubHud();
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [gameManager]);

  const { phase, loading, screen, gameState, profile, settings, cameraPreset, statusBanner } = snap;
  const hoverSound = () => gameManager.playHoverSound();

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#080B10]">
      {/* Persistent Three.js Canvas (switches cleanly between ShowcaseScene & RaceScene) */}
      <WebGLCanvas gameManager={gameManager} />

      {/* Polished Loading Screen */}
      <AnimatePresence>
        {phase === 'loading' && <LoadingScreen key="loading" loading={loading} />}
      </AnimatePresence>

      {/* Active Race HUD (Playing, Paused, Finished) */}
      {phase === 'ready' && gameState !== 'title' && hudData.telemetry && (
        <RaceHud
          telemetry={hudData.telemetry}
          result={hudData.result}
          activityResult={hudData.activityResult}
          worldName={getWorldById(profile.selectedWorld).name}
          postRaceView={snap.postRaceView}
          weatherPreset={settings.weatherPreset}
          mobileLayout={settings.driving.mobileLayout}
          isPaused={gameState === 'paused'}
          onPause={() => gameManager.pauseRace()}
          onResume={() => gameManager.resumeRace()}
          onRestart={() => gameManager.restartRace()}
          onExitToGarage={() => gameManager.exitRaceToGarage()}
          onCycleCamera={() => gameManager.cycleRaceCamera()}
          onSetPostRaceView={(mode) => gameManager.setPostRaceView(mode)}
          onTouchControl={(key, active) => gameManager.setTouchControl(key, active)}
          onTouchAnalog={(patch) => gameManager.setTouchAnalog(patch)}
          onTouchPulse={(action) => gameManager.triggerTouchAction(action)}
          onActivatePowerUp={() => gameManager.activatePowerUp()}
        />
      )}

      {/* Main Menu & Sub-screens when in Showcase/Garage state */}
      {phase === 'ready' && gameState === 'title' && (
        <AnimatePresence mode="wait">
          {screen === 'main' && (
            <motion.div
              key="main"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 z-20 pointer-events-none"
            >
              <MainMenu
                profile={profile}
                settings={settings}
                onNavigate={(id) => gameManager.setScreen(id)}
                onContinueCareer={() => void gameManager.continueCareer()}
                onStartFreeRoam={() => void gameManager.startFreeRoam()}
                onHoverSound={hoverSound}
                onToggleAtmosphere={() => {
                  const idx = WEATHER_CATALOG.findIndex((w) => w.id === settings.weatherPreset);
                  const nextWeather: WeatherPresetId =
                    WEATHER_CATALOG[(idx + 1) % WEATHER_CATALOG.length].id;
                  gameManager.updateSettings({ weatherPreset: nextWeather });
                }}
                onToggleMute={() =>
                  gameManager.updateSettings({ audio: { muted: !settings.audio.muted } })
                }
              />
            </motion.div>
          )}

          {screen === 'play' && (
            <motion.div
              key="play"
              initial={{ opacity: 0, x: -18 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -18 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 z-30 pointer-events-none"
            >
              <DestinationSelectScreen
                profile={profile}
                weatherPreset={settings.weatherPreset}
                onSelectWeather={(weatherPreset) => gameManager.updateSettings({ weatherPreset })}
                onSelectWorld={(id) => gameManager.selectWorld(id)}
                onSelectVehicle={(id) => void gameManager.selectVehicle(id)}
                onSelectMode={(id) => gameManager.selectMode(id)}
                onSelectDifficulty={(diff) => gameManager.selectDifficulty(diff)}
                onStartRace={(trackId) => void gameManager.startRace(trackId)}
                onStartFreeRoam={(worldId) => void gameManager.startFreeRoam(worldId)}
                onBack={() => gameManager.setScreen('main')}
                onHoverSound={hoverSound}
              />
            </motion.div>
          )}

          {screen === 'activities' && (
            <motion.div
              key="activities"
              initial={{ opacity: 0, x: -18 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -18 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 z-30 pointer-events-none"
            >
              <ActivitiesScreen
                profile={profile}
                onStartActivity={(id) => void gameManager.startActivity(id)}
                onBack={() => gameManager.setScreen('main')}
                onHoverSound={hoverSound}
              />
            </motion.div>
          )}

          {(screen === 'career' || screen === 'profile') && (
            <motion.div
              key={screen}
              initial={{ opacity: 0, x: -18 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -18 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 z-30 pointer-events-none"
            >
              <CareerProfileScreen
                mode={screen}
                profile={profile}
                onUpdateDriverName={(name) => gameManager.updateDriverName(name)}
                onStartCareerEvent={(eventId) => void gameManager.startCareerEvent(eventId)}
                onBack={() => gameManager.setScreen('main')}
                onHoverSound={hoverSound}
              />
            </motion.div>
          )}

          {screen === 'collection' && (
            <motion.div
              key="collection"
              initial={{ opacity: 0, x: -18 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -18 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 z-30 pointer-events-none"
            >
              <CollectionScreen
                profile={profile}
                onSelectVehicle={(id) => void gameManager.selectVehicle(id)}
                onUnlockVehicle={(id) => void gameManager.unlockVehicle(id)}
                onTestDrive={(id) => {
                  void gameManager.selectVehicle(id).then(() => gameManager.testDriveSelectedVehicle());
                }}
                onBack={() => gameManager.setScreen('main')}
                onHoverSound={hoverSound}
              />
            </motion.div>
          )}

          {(screen === 'garage' || screen === 'customization') && (
            <motion.div
              key={screen}
              initial={{ opacity: 0, x: -18 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -18 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 z-30 pointer-events-none"
            >
              <GaragePreviewScreen
                mode={screen}
                profile={profile}
                cameraPreset={cameraPreset}
                onSelectCameraPreset={(preset) => gameManager.setCameraPreset(preset)}
                onSelectWorkshopZone={(zone) => gameManager.setWorkshopZone(zone)}
                onUpdateCustomization={(patch) => gameManager.updateCustomization(patch)}
                onPurchaseUpgrade={(part) => gameManager.purchaseUpgrade(part)}
                onUpdateTuning={(patch) => gameManager.updateTuningSetup(patch)}
                onRepairVehicle={() => gameManager.repairSelectedVehicle()}
                onTestDrive={() => void gameManager.testDriveSelectedVehicle()}
                onBack={() => gameManager.setScreen('main')}
                onHoverSound={hoverSound}
              />
            </motion.div>
          )}

          {screen === 'multiplayer' && (
            <motion.div
              key="multiplayer"
              initial={{ opacity: 0, x: -18 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -18 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 z-30 pointer-events-none"
            >
              <MultiplayerScreen
                profile={profile}
                onBack={() => gameManager.setScreen('main')}
                onHoverSound={hoverSound}
              />
            </motion.div>
          )}

          {screen === 'settings' && (
            <motion.div
              key="settings"
              initial={{ opacity: 0, x: -18 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -18 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 z-30 pointer-events-none"
            >
              <SettingsScreen
                settings={settings}
                onApplyPreset={(preset) => gameManager.applyQualityPreset(preset)}
                onApplyDrivingPreset={(preset) => gameManager.applyDrivingPreset(preset)}
                onResetControls={() => gameManager.resetControlBindings()}
                onUpdateSettings={(patch) => gameManager.updateSettings(patch)}
                onResetDefaults={() => gameManager.resetSettingsDefaults()}
                onBack={() => gameManager.setScreen('main')}
                onHoverSound={hoverSound}
              />
            </motion.div>
          )}
        </AnimatePresence>
      )}

      {/* Subtle System Status Banner */}
      <AnimatePresence>
        {statusBanner && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            className="fixed bottom-6 right-6 z-40 px-4 py-2.5 bg-[#0B0F17]/95 border border-[#00E5FF]/60 text-xs font-semibold uppercase tracking-wider text-[#F4F6FA] rounded-sm shadow-lg"
          >
            {statusBanner}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default App;
