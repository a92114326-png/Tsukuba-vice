import { useEffect, useRef, useState } from 'react';
import { GameHUD } from './components/GameHUD';
import { PauseGameOverModal } from './components/PauseGameOverModal';
import { PhoneModal } from './components/PhoneModal';
import { StoryCutsceneOverlay, StoryFinaleModal } from './components/StoryCutsceneOverlay';
import { TitleScreen } from './components/TitleScreen';
import { VaultMinigameModal } from './components/VaultMinigameModal';
import { WarDashboardModal } from './components/WarDashboardModal';
import { soundFX } from './game/audio';
import { NationWarManager } from './game/nationWarSystem';
import {
  INITIAL_PROTAGONISTS,
  INITIAL_SNS_POSTS,
  MISSIONS,
} from './game/rules';
import {
  deleteGameSave,
  listGameSaves,
  SaveSlotId,
  SaveSlotMeta,
} from './game/saveSystem';
import {
  ForceCommandOrder,
  GameHudSnapshot,
  MilitaryAssignment,
  MilitaryBranch,
  NationId,
  WeaponId,
} from './game/types';
import { TsukubaWorldEngine } from './game/worldEngine';

const INITIAL_WAR_DASHBOARD = new NationWarManager().getSnapshot(0, 8);

const INITIAL_HUD: GameHudSnapshot = {
  screen: 'title',
  gameMode: 'story',
  storyCompleted: false,
  cutscene: null,
  activeId: 'kotaro',
  protagonists: INITIAL_PROTAGONISTS,
  sharedCash: 45000,
  relationshipScore: 76,
  relationshipStage: 'Crazy in Love',
  wantedStars: 0,
  crimeScore: 0,
  heat: { faceRecognized: false, outfitAlert: false, vehiclePlateKnown: false, witnesses: 0 },
  weather: 'clear',
  timeOfDay: 15.5,
  biome: 'city',
  currentNationName: 'つくば市（研究学園国家）',
  isSwimming: false,
  disguisedInFactionVehicle: false,
  equippedWeapon: 'pistol',
  carriedWeapons: ['pistol', 'smg', 'knife'],
  trunkWeapons: ['assault_rifle', 'rail_carbine'],
  ammo: { pistol: 999, smg: 180, assault_rifle: 120, rail_carbine: 60, rpg: 4, knife: 999 },
  inVehicle: {
    active: false,
    kind: null,
    name: '',
    speedKmh: 0,
    fuel: 100,
    altitude: 0,
    plate: '',
    hp: 0,
    maxHp: 100,
    faction: 'neutral',
    boostActive: false,
    boostGauge: 100,
    boostMultiplier: 1,
  },
  insideBuilding: { active: false, facilityId: null, facilityName: '', kind: null },
  focusActive: false,
  isCrouching: false,
  autoAimTargetName: null,
  manualAimOnly: false,
  arenaHud: null,
  currentMission: MISSIONS[0],
  completedMissionCount: 0,
  nearbyPrompt: null,
  playerPos: { x: 0, y: 0, z: 8, yaw: 0 },
  cameraYaw: 0,
  minimapBlips: [],
  snsPosts: INITIAL_SNS_POSTS,
  toastMessage: null,
  i3sStatus: { loadedNodes: 0, buildingsCount: 0, loading: true },
  stats: { kills: 0, heistsCompleted: 0, lootCollected: 0, playTimeSeconds: 0 },
  warState: {
    warActive: false,
    autoWarEnabled: true,
    playerOwnsNation: false,
    controlledSide: 'none',
    dictatorshipAlerted: false,
    alertedNationIds: [],
    commandOrder: 'attack_tsukuba',
    branchAssignments: INITIAL_WAR_DASHBOARD.branchAssignments,
    dictatorAlive: true,
    dictatorHp: 950,
    dictatorMaxHp: 950,
    dictatorDistMeters: 3750,
    jsdfCommanderAlive: true,
    jsdfCommanderHp: 900,
    jsdfCommanderMaxHp: 900,
    jsdfCommanderDistMeters: 500,
    playerArmyCount: 0,
    playerNavyCount: 0,
    playerAirCount: 0,
    tsukubaForcesCount: 0,
    dictatorshipForcesCount: 0,
    dashboard: INITIAL_WAR_DASHBOARD,
  },
};

export default function App() {
  const mountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<TsukubaWorldEngine | null>(null);
  const swipePointerRef = useRef<{
    id: number;
    startX: number;
    startY: number;
    x: number;
    y: number;
    moved: boolean;
    holdingFire: boolean;
    holdTimer: number | null;
  } | null>(null);

  const [hud, setHud] = useState<GameHudSnapshot>(INITIAL_HUD);
  const [phoneOpen, setPhoneOpen] = useState(false);
  const [phoneTab, setPhoneTab] = useState<'sns' | 'missions' | 'duo' | 'trunk' | 'nation'>('sns');
  const [warDashboardOpen, setWarDashboardOpen] = useState(false);
  const [vaultOpen, setVaultOpen] = useState(false);
  const [storyFinaleDismissed, setStoryFinaleDismissed] = useState(false);
  const [muted, setMuted] = useState(false);
  const [saveSlots, setSaveSlots] = useState<SaveSlotMeta[]>(() => listGameSaves());

  const refreshSaves = () => {
    setSaveSlots(listGameSaves());
  };

  useEffect(() => {
    if (hud.screen === 'paused' || hud.screen === 'title' || hud.screen === 'gameover') {
      setSaveSlots(listGameSaves());
    }
  }, [hud.screen]);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    document.body.dataset.state = 'title';
    const engine = new TsukubaWorldEngine(el, {
      onHudUpdate: (snapshot) => setHud(snapshot),
      onOpenVaultMinigame: () => setVaultOpen(true),
      onTogglePhone: () => setPhoneOpen((prev) => !prev),
    });
    engineRef.current = engine;

    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      engine.startGame();
    }

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  return (
    <div
      className="relative w-full h-full overflow-hidden bg-slate-950 touch-none select-none"
      onContextMenu={(e) => e.preventDefault()}
      onPointerDown={(e) => {
        if (
          hud.screen !== 'playing' ||
          hud.cutscene?.active ||
          phoneOpen ||
          vaultOpen ||
          warDashboardOpen
        ) {
          return;
        }
        if ((e.target as HTMLElement | null)?.closest('button, [role="dialog"], [role="application"]')) {
          return;
        }
        if (swipePointerRef.current) {
          return;
        }
        const isRightFireDrag =
          e.button === 2 &&
          hud.arenaHud?.encounterType !== 'duel_1v1';
        if (isRightFireDrag) {
          engineRef.current?.setFiring(true);
        }
        const canHoldShoot = e.button === 0 && hud.arenaHud?.encounterType !== 'duel_1v1';
        const holdTimer = canHoldShoot
          ? window.setTimeout(() => {
              const cur = swipePointerRef.current;
              if (cur && cur.id === e.pointerId && !cur.moved) {
                cur.holdingFire = true;
                engineRef.current?.setFiring(true);
              }
            }, 135)
          : null;
        swipePointerRef.current = {
          id: e.pointerId,
          startX: e.clientX,
          startY: e.clientY,
          x: e.clientX,
          y: e.clientY,
          moved: false,
          holdingFire: isRightFireDrag,
          holdTimer,
        };
        try {
          (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        } catch {
          // Ignore if pointer capture is unsupported
        }
      }}
      onPointerMove={(e) => {
        const swipe = swipePointerRef.current;
        if (!swipe || swipe.id !== e.pointerId) return;
        const dx = e.clientX - swipe.x;
        const dy = e.clientY - swipe.y;
        swipe.x = e.clientX;
        swipe.y = e.clientY;
        if (!swipe.moved && Math.hypot(e.clientX - swipe.startX, e.clientY - swipe.startY) >= 5) {
          swipe.moved = true;
          if (swipe.holdTimer !== null) {
            clearTimeout(swipe.holdTimer);
            swipe.holdTimer = null;
          }
        }
        if (swipe.moved) {
          engineRef.current?.swipeCamera(dx, dy);
        }
      }}
      onPointerUp={(e) => {
        const swipe = swipePointerRef.current;
        if (swipe?.id === e.pointerId) {
          if (swipe.holdTimer !== null) {
            clearTimeout(swipe.holdTimer);
          }
          if (swipe.holdingFire) {
            engineRef.current?.setFiring(false);
          } else if (!swipe.moved && e.button === 0) {
            engineRef.current?.triggerTapFire();
          }
          swipePointerRef.current = null;
          try {
            (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
          } catch {
            // Ignore
          }
        }
      }}
      onPointerCancel={(e) => {
        const swipe = swipePointerRef.current;
        if (swipe?.id === e.pointerId) {
          if (swipe.holdTimer !== null) {
            clearTimeout(swipe.holdTimer);
          }
          if (swipe.holdingFire) {
            engineRef.current?.setFiring(false);
          }
          swipePointerRef.current = null;
        }
      }}
    >
      {/* Dedicated WebGL Canvas Container */}
      <div
        ref={mountRef}
        data-testid="game-canvas-container"
        className={`w-full h-full ${
          hud.arenaHud?.encounterType === 'cover_shootout'
            ? 'cursor-crosshair'
            : 'cursor-grab active:cursor-grabbing'
        }`}
      />

      {hud.screen === 'title' && (
        <TitleScreen
          onStart={(mode) => {
            setStoryFinaleDismissed(false);
            setPhoneOpen(false);
            setWarDashboardOpen(false);
            engineRef.current?.startGame(mode);
          }}
          onContinue={() => {
            setStoryFinaleDismissed(false);
            engineRef.current?.continueFromLatestSave();
            refreshSaves();
          }}
          latestSave={saveSlots[0] ?? null}
          i3sBuildingsCount={hud.i3sStatus.buildingsCount}
        />
      )}

      {hud.screen === 'playing' && (
        <GameHUD
          hud={hud}
          muted={muted}
          onStickChange={(x, y) => engineRef.current?.setStickInput(x, y)}
          onFireChange={(firing) => engineRef.current?.setFiring(firing)}
          onDuelMove={(move) => engineRef.current?.triggerDuelMove(move)}
          onVehicleVertical={(dir) => engineRef.current?.setVehicleVertical(dir)}
          onToggleBoost={() => engineRef.current?.toggleAircraftBoost()}
          onSwitchProtagonist={() => engineRef.current?.switchProtagonist()}
          onToggleTransform={() => engineRef.current?.toggleTransform()}
          onToggleFocus={() => engineRef.current?.toggleFocus()}
          onToggleCrouch={() => engineRef.current?.toggleCrouch()}
          onCameraSwipe={(dx, dy) => engineRef.current?.swipeCamera(dx, dy)}
          onToggleVehicle={() => engineRef.current?.toggleVehicle()}
          onInteract={() => engineRef.current?.interact()}
          onOpenPhone={() => {
            setPhoneTab('sns');
            setPhoneOpen(true);
          }}
          onOpenCampaign={() => {
            setPhoneTab('missions');
            setPhoneOpen(true);
          }}
          onOpenWarCommand={() => {
            setPhoneTab('nation');
            setPhoneOpen(true);
          }}
          onOpenWarDashboard={() => setWarDashboardOpen(true)}
          onToggleWar={() => engineRef.current?.toggleWarWithTsukuba()}
          onDeployForce={(branch) => engineRef.current?.deployForce(branch)}
          onSetForceOrder={(order: ForceCommandOrder) => engineRef.current?.setForceOrder(order)}
          onCycleWeather={() => engineRef.current?.cycleWeather()}
          onSelectWeaponSlot={(idx) => engineRef.current?.selectWeaponSlot(idx)}
          onToggleMute={() => {
            engineRef.current?.toggleMute();
            setMuted(soundFX.isMuted());
          }}
          onPause={() => {
            engineRef.current?.setScreen('paused');
            refreshSaves();
          }}
        />
      )}

      {hud.screen === 'playing' && hud.cutscene?.active && (
        <StoryCutsceneOverlay
          cutscene={hud.cutscene}
          onAdvance={() => engineRef.current?.advanceCutscene()}
          onSkip={() => engineRef.current?.skipCutscene()}
        />
      )}

      <StoryFinaleModal
        visible={
          hud.screen === 'playing' &&
          hud.gameMode === 'story' &&
          hud.storyCompleted &&
          !hud.cutscene?.active &&
          !storyFinaleDismissed
        }
        sharedCash={hud.sharedCash}
        kills={hud.stats.kills}
        onContinueExplore={() => setStoryFinaleDismissed(true)}
        onSwitchOpenWorld={() => {
          setStoryFinaleDismissed(true);
          engineRef.current?.restartGame('open_world');
        }}
        onReturnTitle={() => {
          setStoryFinaleDismissed(false);
          engineRef.current?.setScreen('title');
        }}
      />

      {warDashboardOpen && hud.screen === 'playing' && hud.gameMode === 'open_world' && (
        <WarDashboardModal
          hud={hud}
          onClose={() => setWarDashboardOpen(false)}
          onDeclareWar={(id: NationId) => engineRef.current?.declareWarOnNation(id)}
          onRecruitAlly={(id: NationId) => engineRef.current?.recruitAllyNation(id)}
          onDeployBranch={(id: NationId, branch) =>
            engineRef.current?.deployNationBranch(id, branch)
          }
          onSetRespawnNation={(id: NationId) =>
            engineRef.current?.setRespawnCapitalNation(id)
          }
          onCeasefireAll={() => engineRef.current?.ceasefireAllNations()}
          onSetForceOrder={(order: ForceCommandOrder) => engineRef.current?.setForceOrder(order)}
          onSetBranchAssignment={(branch: MilitaryBranch, assignment: MilitaryAssignment) =>
            engineRef.current?.setBranchAssignment(branch, assignment)
          }
          onToggleAutoWar={() => engineRef.current?.toggleAutoWar()}
        />
      )}

      {phoneOpen && hud.screen === 'playing' && (
        <PhoneModal
          hud={hud}
          initialTab={phoneTab}
          onClose={() => setPhoneOpen(false)}
          onTransferTrunk={(wid: WeaponId) => engineRef.current?.transferWeaponToTrunk(wid)}
          onToggleAutoWar={() => engineRef.current?.toggleAutoWar()}
          onToggleWar={() => engineRef.current?.toggleWarWithTsukuba()}
          onDeployForce={(branch) => engineRef.current?.deployForce(branch)}
          onSetForceOrder={(order: ForceCommandOrder) => engineRef.current?.setForceOrder(order)}
          onDeployToMission={() => engineRef.current?.deployToCurrentMission()}
        />
      )}

      {vaultOpen && hud.screen === 'playing' && (
        <VaultMinigameModal
          onSuccess={(bonus) => {
            setVaultOpen(false);
            engineRef.current?.onVaultCrackedSuccess(bonus);
          }}
          onClose={() => setVaultOpen(false)}
        />
      )}

      <PauseGameOverModal
        hud={hud}
        saveSlots={saveSlots}
        onResume={() => engineRef.current?.setScreen('playing')}
        onRestart={() => engineRef.current?.restartGame()}
        onTitle={() => engineRef.current?.setScreen('title')}
        onSelectRespawnNation={(id: NationId) => engineRef.current?.setRespawnCapitalNation(id)}
        onRespawnAtCapital={() => engineRef.current?.respawnAtSelectedCapital()}
        onSaveSlot={(slotId: SaveSlotId) => {
          const ok = engineRef.current?.saveToSlot(slotId) ?? false;
          refreshSaves();
          return ok;
        }}
        onLoadSlot={(slotId: SaveSlotId) => {
          const ok = engineRef.current?.loadFromSlot(slotId) ?? false;
          refreshSaves();
          return ok;
        }}
        onDeleteSlot={(slotId: SaveSlotId) => {
          deleteGameSave(slotId);
          refreshSaves();
        }}
      />
    </div>
  );
}
