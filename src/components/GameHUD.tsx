import React from 'react';
import {
  BarChart3,
  Car,
  Crosshair,
  Eye,
  Flag,
  Pause,
  Phone,
  RefreshCw,
  Sparkles,
  Star,
  Sun,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { MISSIONS, WEAPONS } from '../game/rules';
import { DuelMoveKind, ForceCommandOrder, GameHudSnapshot } from '../game/types';
import { Minimap } from './Minimap';
import { VirtualJoystick } from './VirtualJoystick';

interface GameHUDProps {
  hud: GameHudSnapshot;
  muted: boolean;
  onStickChange: (x: number, y: number) => void;
  onFireChange: (firing: boolean) => void;
  onDuelMove: (move: DuelMoveKind) => void;
  onVehicleVertical: (dir: number) => void;
  onToggleBoost: () => void;
  onSwitchProtagonist: () => void;
  onToggleTransform: () => void;
  onToggleFocus: () => void;
  onToggleCrouch: () => void;
  onCameraSwipe: (dx: number, dy: number) => void;
  onToggleVehicle: () => void;
  onInteract: () => void;
  onOpenPhone: () => void;
  onOpenCampaign: () => void;
  onOpenWarCommand: () => void;
  onOpenWarDashboard: () => void;
  onToggleWar: () => void;
  onDeployForce: (branch: 'army' | 'navy' | 'air') => void;
  onSetForceOrder: (order: ForceCommandOrder) => void;
  onCycleWeather: () => void;
  onSelectWeaponSlot: (idx: number) => void;
  onToggleMute: () => void;
  onPause: () => void;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  hud,
  muted,
  onStickChange,
  onFireChange,
  onDuelMove,
  onVehicleVertical,
  onToggleBoost,
  onSwitchProtagonist,
  onToggleTransform,
  onToggleFocus,
  onToggleCrouch,
  onCameraSwipe,
  onToggleVehicle,
  onInteract,
  onOpenPhone,
  onOpenCampaign,
  onOpenWarCommand,
  onOpenWarDashboard,
  onToggleWar,
  onDeployForce,
  onSetForceOrder,
  onCycleWeather,
  onSelectWeaponSlot,
  onToggleMute,
  onPause,
}) => {
  const shootDragRef = React.useRef<{ id: number; x: number; y: number } | null>(null);
  if (hud.cutscene?.active) return null;
  const isStoryMode = hud.gameMode === 'story';
  const isDuelArena = hud.arenaHud?.encounterType === 'duel_1v1';
  const active = hud.protagonists[hud.activeId];
  const nearbyRegionalCommander = hud.warState.dashboard.nations.find(
    (n) =>
      n.id !== 'tsukuba' &&
      n.id !== 'arcadia' &&
      n.leaderAlive &&
      !n.conquered &&
      n.leaderDistMeters < 180,
  );
  const isAir =
    hud.inVehicle.active &&
    (hud.inVehicle.kind === 'helicopter' ||
      hud.inVehicle.kind === 'fighter_jet' ||
      hud.inVehicle.kind === 'bomber');
  const distToMission = Math.round(
    Math.hypot(
      hud.currentMission.targetX - hud.playerPos.x,
      hud.currentMission.targetZ - hud.playerPos.z,
    ),
  );

  const shortCityName = (n: { id: string; jpName: string } | undefined) => {
    if (!n) return '敵国';
    if (n.id === 'arcadia') return 'アルカディア';
    return n.jpName.split('（')[0].replace(/市$/, '');
  };
  const { dashboard } = hud.warState;
  const fallbackTargetId =
    hud.warState.branchAssignments.army.mode === 'attack_nation'
      ? hud.warState.branchAssignments.army.nationId
      : hud.warState.controlledSide === 'tsukuba'
        ? 'arcadia'
        : 'tsukuba';
  const attackTargetNation =
    dashboard.nations.find((n) => n.id === (dashboard.activeTargetNationId ?? fallbackTargetId)) ??
    dashboard.nations.find((n) => n.status === 'at_war' || n.status === 'enemy_ally') ??
    dashboard.nations[1];
  const homeNation =
    dashboard.nations.find((n) => n.status === 'player_controlled') ??
    dashboard.nations.find((n) => n.status === 'allied') ??
    dashboard.nations.find(
      (n) => n.id === (hud.warState.controlledSide === 'dictatorship' ? 'arcadia' : 'tsukuba'),
    ) ??
    dashboard.nations[0];
  const attackLabel = `${shortCityName(attackTargetNation)}総攻撃`;
  const defendLabel = `${shortCityName(homeNation)}防衛`;

  const weatherLabels: Record<string, string> = {
    clear: '晴天・昼',
    sunset: '夕暮れ',
    night_rain: '夜間・雨',
    foggy_dawn: '朝霧',
  };

  const biomeLabels: Record<string, string> = {
    city: 'つくば市街',
    airbase: '航空自衛隊 百里基地',
    desert: '西部砂漠・岩場',
    beach: 'つくば東海岸',
    ocean: '外洋・大西洋域',
    island: '無人島・原生林',
    dictatorship: '新帝国 首都市街',
    dictator_base: '新帝国 軍事基地',
    dictator_forest: '新帝国 奥地森林',
    dictator_lake: '新帝国 霊湖',
    regional_city: '世界各国 都市市街網',
    regional_nature: '各国固有自然・名勝地',
  };

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-2.5 sm:p-4">
      {/* Center Crosshair + Auto-Aim / Manual-Aim Indicator */}
      {!isDuelArena && (() => {
        const manualTarget = hud.arenaHud?.cover?.reticleTargetName ?? null;
        const manualHp = hud.arenaHud?.cover?.reticleTargetHp ?? null;
        const manualMaxHp = hud.arenaHud?.cover?.reticleTargetMaxHp ?? null;
        const hitmarkerActive = Boolean(hud.arenaHud?.cover?.hitmarkerActive);
        return (
          <div className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none flex items-center justify-center">
            <Crosshair
              className={`w-7 h-7 transition-transform ${
                hud.manualAimOnly
                  ? hitmarkerActive
                    ? 'text-amber-300 scale-125'
                    : manualTarget
                      ? 'text-rose-500 scale-110'
                      : 'text-amber-400'
                  : hud.autoAimTargetName
                    ? 'text-rose-500'
                    : 'text-white/60'
              }`}
            />
            {hud.manualAimOnly && (
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-1.5 h-1.5 rounded-full bg-current pointer-events-none" />
            )}
            {hud.manualAimOnly ? (
              <div className="absolute top-full mt-4 flex flex-col items-center gap-1 whitespace-nowrap">
                <span
                  data-testid="manual-aim-badge"
                  className={`px-2.5 py-0.5 rounded bg-slate-950/90 border text-[10px] font-bold ${
                    manualTarget
                      ? 'border-rose-500 text-rose-300'
                      : 'border-amber-400/70 text-amber-300'
                  }`}
                >
                  {manualTarget
                    ? `照準捕捉: ${manualTarget}${
                        manualHp !== null && manualMaxHp !== null
                          ? ` [HP ${manualHp}/${manualMaxHp}]`
                          : ''
                      }（発砲 / 射撃ボタン長押しスワイプで照準）`
                    : hud.equippedWeapon === 'knife'
                      ? 'コンバットナイフ装備（接近して射撃ボタン/Spaceで斬撃）'
                      : '手動照準（オートエイム無効 · 右画面スワイプ&発砲 / 射撃長押しスワイプ対応）'}
                </span>
                {manualTarget && manualHp !== null && manualMaxHp !== null && manualMaxHp > 0 && (
                  <div className="w-40 h-1.5 rounded-full bg-slate-950/90 border border-rose-500/50 overflow-hidden">
                    <div
                      className="h-full bg-rose-500 transition-all duration-100"
                      style={{ width: `${Math.max(0, Math.min(100, (manualHp / manualMaxHp) * 100))}%` }}
                    />
                  </div>
                )}
              </div>
            ) : (
              hud.autoAimTargetName && (
                <span className="absolute top-full mt-1.5 px-1.5 py-0.5 rounded bg-rose-950/85 text-[10px] font-bold text-rose-200 whitespace-nowrap">
                  AUTO-AIM: {hud.autoAimTargetName}
                </span>
              )
            )}
          </div>
        );
      })()}

      {/* Top Row: Left (Minimap + Guided Mission) & Right (Cash, Wanted, Heat, Utilities) */}
      <div className="flex items-start justify-between gap-2">
        {/* Top-Left Cluster */}
        <div className="flex flex-col sm:flex-row items-start gap-1.5 sm:gap-2 min-w-0">
          <Minimap
            playerX={hud.playerPos.x}
            playerZ={hud.playerPos.z}
            cameraYaw={hud.cameraYaw}
            blips={hud.minimapBlips}
          />
          {!hud.arenaHud && (
            <div className="max-w-[152px] sm:max-w-[300px] bg-slate-950/88 border border-slate-700/80 rounded-xl px-2 py-1.5 sm:px-3 sm:py-2 shadow-lg min-w-0 pointer-events-auto">
              <div className="flex items-center justify-between gap-1.5 text-[10px] font-bold text-rose-400">
                <span className="truncate">
                  {isStoryMode ? 'STORY · ' : ''}ACT {hud.currentMission.actNumber} · OP {hud.currentMission.stepNumber}/{MISSIONS.length} · {hud.currentMission.operationCode}
                </span>
                <span className="font-mono-num text-slate-300 shrink-0">{distToMission}m</span>
              </div>
              <div className="text-[11px] sm:text-xs font-bold text-white leading-tight mt-0.5 truncate sm:whitespace-normal">
                {hud.currentMission.title}
              </div>
              <div className="hidden sm:block text-[11px] text-slate-300 mt-0.5 leading-snug line-clamp-2">
                {hud.currentMission.instruction}
              </div>
              <div className="hidden sm:block text-[10px] text-amber-300/95 mt-0.5 leading-snug line-clamp-1">
                {hud.currentMission.briefingSpeaker}: {hud.currentMission.briefingLine}
              </div>
              <div className="mt-1 flex items-center justify-between gap-1.5">
                <span className="text-[10px] font-semibold text-sky-300 truncate">
                  {hud.insideBuilding.active
                    ? `屋内: ${hud.insideBuilding.facilityName}`
                    : `${hud.currentNationName} · ${biomeLabels[hud.biome] ?? '海上'}${hud.isSwimming ? ' · 遊泳中' : ''}`}
                </span>
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onOpenCampaign();
                  }}
                  className="shrink-0 px-1.5 py-0.5 rounded bg-rose-700/90 hover:bg-rose-600 border border-rose-400/70 text-[10px] font-bold text-white cursor-pointer"
                >
                  作戦一覧/降下
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Top-Right Cluster */}
        <div className="flex flex-col items-end gap-1 shrink-0">
          <div className="flex items-center gap-0.5 sm:gap-1.5 pointer-events-auto">
            <div className="bg-slate-950/85 border border-slate-700/80 rounded-lg px-1.5 py-1 sm:px-2.5 sm:py-1.5 text-right">
              <div className="hidden sm:block text-[10px] text-slate-400">共有銀行残高</div>
              <div className="text-[11px] sm:text-sm font-mono-num font-bold text-emerald-400 whitespace-nowrap">
                ¥{hud.sharedCash.toLocaleString()}
              </div>
            </div>

            <button
              type="button"
              tabIndex={-1}
              aria-label="天気・時間帯を切替"
              onClick={(e) => {
                e.currentTarget.blur();
                onCycleWeather();
              }}
              className="w-7 h-7 sm:w-auto sm:h-10 sm:px-2.5 rounded-lg bg-slate-950/85 border border-slate-700 text-xs font-semibold text-amber-300 hover:bg-slate-800 flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <Sun className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              <span className="hidden sm:inline">{weatherLabels[hud.weather]}</span>
            </button>

            {!isStoryMode && (
              <>
                <button
                  type="button"
                  tabIndex={-1}
                  aria-label="戦況ダッシュボードを開く"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onOpenWarDashboard();
                  }}
                  className="h-7 sm:h-10 px-1.5 sm:px-2.5 rounded-lg bg-slate-950/85 border border-sky-500/70 text-sky-300 hover:bg-slate-800 text-[10px] sm:text-xs font-bold flex items-center justify-center gap-0.5 sm:gap-1 cursor-pointer whitespace-nowrap"
                >
                  <BarChart3 className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                  <span>戦況</span>
                </button>

                <button
                  type="button"
                  tabIndex={-1}
                  aria-label="戦争・陸海空軍指揮を開く"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onOpenWarCommand();
                  }}
                  className={`h-7 sm:h-10 px-1.5 sm:px-2.5 rounded-lg border text-[10px] sm:text-xs font-bold flex items-center justify-center gap-0.5 sm:gap-1 cursor-pointer whitespace-nowrap ${
                    hud.warState.warActive
                      ? 'bg-rose-700 border-rose-400 text-white hover:bg-rose-600'
                      : hud.warState.playerOwnsNation
                        ? 'bg-amber-600 border-amber-300 text-white hover:bg-amber-500'
                        : 'bg-slate-950/85 border-amber-500/70 text-amber-300 hover:bg-slate-800'
                  }`}
                >
                  <Flag className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                  <span className="sm:hidden">{hud.warState.warActive ? '戦争' : '軍/戦'}</span>
                  <span className="hidden sm:inline">{hud.warState.warActive ? '戦争中' : '戦争/軍隊'}</span>
                </button>
              </>
            )}

            <button
              type="button"
              tabIndex={-1}
              aria-label="スマートフォンを開く"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenPhone();
              }}
              className="w-7 h-7 sm:w-10 sm:h-10 rounded-lg bg-slate-950/85 border border-slate-700 text-sky-400 hover:bg-slate-800 flex items-center justify-center cursor-pointer"
            >
              <Phone className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label={muted ? '音声オン' : 'ミュート'}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              className="hidden sm:flex w-10 h-10 rounded-lg bg-slate-950/85 border border-slate-700 text-slate-200 hover:bg-slate-800 items-center justify-center cursor-pointer"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label="一時停止"
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              className="w-7 h-7 sm:w-10 sm:h-10 rounded-lg bg-slate-950/85 border border-slate-700 text-slate-200 hover:bg-slate-800 flex items-center justify-center cursor-pointer"
            >
              <Pause className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>
          </div>

          {/* 6-Star Wanted + Heat Profile (Open World Only) */}
          {!isStoryMode && (
            <div className="flex items-center gap-1.5 bg-slate-950/85 border border-slate-700/80 rounded-lg px-2 py-0.5 sm:px-2.5 sm:py-1">
              <div className="flex items-center gap-0.5" aria-label={`手配度 ${hud.wantedStars}つ星`}>
                {[1, 2, 3, 4, 5, 6].map((star) => (
                  <Star
                    key={star}
                    className={`w-3 h-3 sm:w-3.5 sm:h-3.5 ${
                      star <= hud.wantedStars
                        ? 'text-amber-400 fill-amber-400'
                        : 'text-slate-700'
                    }`}
                  />
                ))}
              </div>
              {(hud.heat.faceRecognized || hud.heat.vehiclePlateKnown) && (
                <span className="text-[10px] font-semibold text-rose-400 whitespace-nowrap">
                  Heat: {hud.heat.faceRecognized ? '顔' : ''}{' '}
                  {hud.heat.vehiclePlateKnown ? '車' : ''}
                </span>
              )}
            </div>
          )}

          {/* Faction Disguise / Nation War Status Badges (Open World Only) */}
          {!isStoryMode &&
            (hud.disguisedInFactionVehicle ||
              hud.warState.warActive ||
              hud.warState.playerOwnsNation ||
              hud.warState.dictatorshipAlerted ||
              hud.warState.alertedNationIds.length > 0) && (
            <div className="flex flex-wrap justify-end gap-1">
              {hud.disguisedInFactionVehicle && (
                <span className="px-2 py-0.5 rounded bg-emerald-950/90 border border-emerald-500/70 text-[10px] font-bold text-emerald-300">
                  潜入変装中
                </span>
              )}
              {hud.warState.dictatorshipAlerted && hud.warState.controlledSide !== 'dictatorship' && (
                <span className="px-2 py-0.5 rounded bg-orange-950/90 border border-orange-500/80 text-[10px] font-bold text-orange-300">
                  アルカディア軍 迎撃中
                </span>
              )}
              {hud.warState.alertedNationIds.map((nid) => {
                const nDef = dashboard.nations.find((n) => n.id === nid);
                return (
                  <span
                    key={nid}
                    className="px-2 py-0.5 rounded bg-orange-950/90 border border-orange-500/80 text-[10px] font-bold text-orange-300"
                  >
                    {shortCityName(nDef)}軍 迎撃中
                  </span>
                );
              })}
              {hud.warState.playerOwnsNation && (
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                    hud.warState.controlledSide === 'tsukuba'
                      ? 'bg-sky-950/90 border-sky-400/70 text-sky-300'
                      : 'bg-amber-950/90 border-amber-400/70 text-amber-300'
                  }`}
                >
                  {shortCityName(homeNation)} 統帥中
                </span>
              )}
              {hud.warState.warActive && (
                <span className="px-2 py-0.5 rounded bg-rose-950/90 border border-rose-500/80 text-[10px] font-bold text-rose-300">
                  交戦中: {shortCityName(attackTargetNation)}方面
                </span>
              )}
              {dashboard.warOutcome === 'player_defeated' && (
                <span className="px-2 py-0.5 rounded bg-rose-900/95 border border-rose-300 text-[10px] font-bold text-white">
                  敗戦・再建中
                </span>
              )}
            </div>
          )}

          {/* Live Military Command Bar once player controls either nation's military (Open World Only) */}
          {!isStoryMode && hud.warState.playerOwnsNation && (
            <div
              className={`pointer-events-auto flex flex-col items-end gap-1 bg-slate-950/90 rounded-lg p-1.5 shadow-lg border ${
                hud.warState.controlledSide === 'tsukuba'
                  ? 'border-sky-400/70'
                  : 'border-amber-500/60'
              }`}
            >
              <div className="flex items-center gap-2 text-[10px] font-mono-num text-slate-300 px-0.5">
                <span
                  className={
                    dashboard.playerCoalitionTreasury < dashboard.defeatThresholds.minTreasury
                      ? 'text-rose-400 font-bold'
                      : 'text-emerald-300'
                  }
                >
                  財力 ¥{dashboard.playerCoalitionTreasury.toLocaleString()}
                </span>
                <span className="text-amber-300">生産力 {dashboard.playerCoalitionProduction}</span>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onDeployForce('army');
                  }}
                  className="px-2 py-1 rounded bg-emerald-700 hover:bg-emerald-600 text-white text-[10px] font-bold cursor-pointer"
                >
                  陸軍({hud.warState.playerArmyCount})
                </button>
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onDeployForce('navy');
                  }}
                  className="px-2 py-1 rounded bg-sky-700 hover:bg-sky-600 text-white text-[10px] font-bold cursor-pointer"
                >
                  海軍({hud.warState.playerNavyCount})
                </button>
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onDeployForce('air');
                  }}
                  className="px-2 py-1 rounded bg-amber-600 hover:bg-amber-500 text-white text-[10px] font-bold cursor-pointer"
                >
                  空軍({hud.warState.playerAirCount})
                </button>
              </div>
              <div className="flex items-center gap-1">
                {(
                  [
                    ['attack_tsukuba', attackLabel],
                    ['escort_player', '護衛'],
                    ['defend_empire', defendLabel],
                  ] as const
                ).map(([ord, label]) => (
                  <button
                    key={ord}
                    type="button"
                    tabIndex={-1}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onSetForceOrder(ord);
                    }}
                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold cursor-pointer border ${
                      hud.warState.commandOrder === ord
                        ? 'bg-amber-500 border-amber-200 text-slate-950'
                        : 'bg-slate-800 border-slate-600 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    {label}
                  </button>
                ))}
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onToggleWar();
                  }}
                  className={`px-1.5 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                    hud.warState.warActive
                      ? 'bg-rose-700 text-white hover:bg-rose-600'
                      : 'bg-slate-700 text-slate-200 hover:bg-slate-600'
                  }`}
                >
                  {hud.warState.warActive ? '停戦' : '開戦'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Dictator Boss HP Bar when approaching Dictator Palace */}
      {hud.warState.dictatorAlive && hud.warState.dictatorDistMeters < 180 && (
        <div className="fixed top-20 sm:top-4 left-1/2 -translate-x-1/2 z-20 pointer-events-none w-56 sm:w-72 bg-slate-950/90 border border-amber-500/80 rounded-xl px-3 py-1.5 shadow-xl">
          <div className="flex items-center justify-between text-[11px] font-bold text-amber-300">
            <span>総統・独裁者ブラッド</span>
            <span className="font-mono-num">
              {hud.warState.dictatorHp}/{hud.warState.dictatorMaxHp}
            </span>
          </div>
          <div className="h-1.5 bg-slate-800 rounded-full mt-1 overflow-hidden">
            <div
              className="h-full bg-rose-500"
              style={{
                width: `${Math.round(
                  (hud.warState.dictatorHp / Math.max(1, hud.warState.dictatorMaxHp)) * 100,
                )}%`,
              }}
            />
          </div>
        </div>
      )}

      {/* Regional Nation Commander Boss HP Bar when approaching any city capital (Open World Only) */}
      {!isStoryMode && nearbyRegionalCommander && (
        <div className="fixed top-20 sm:top-4 left-1/2 -translate-x-1/2 z-20 pointer-events-none w-56 sm:w-72 bg-slate-950/90 border border-emerald-400/80 rounded-xl px-3 py-1.5 shadow-xl">
          <div className="flex items-center justify-between text-[11px] font-bold text-emerald-300">
            <span className="truncate">{nearbyRegionalCommander.leaderName}</span>
            <span className="font-mono-num shrink-0 ml-2">
              {nearbyRegionalCommander.leaderHp}/{nearbyRegionalCommander.leaderMaxHp}
            </span>
          </div>
          <div className="h-1.5 bg-slate-800 rounded-full mt-1 overflow-hidden">
            <div
              className="h-full bg-emerald-400"
              style={{
                width: `${Math.round(
                  (nearbyRegionalCommander.leaderHp /
                    Math.max(1, nearbyRegionalCommander.leaderMaxHp)) *
                    100,
                )}%`,
              }}
            />
          </div>
        </div>
      )}

      {/* JSDF Commander Boss HP Bar when approaching Hyakuri Command HQ (Open World Only) */}
      {!isStoryMode &&
        hud.warState.jsdfCommanderAlive &&
        hud.warState.jsdfCommanderDistMeters < 140 &&
        hud.warState.controlledSide !== 'tsukuba' && (
          <div className="fixed top-20 sm:top-4 left-1/2 -translate-x-1/2 z-20 pointer-events-none w-56 sm:w-72 bg-slate-950/90 border border-sky-400/80 rounded-xl px-3 py-1.5 shadow-xl">
            <div className="flex items-center justify-between text-[11px] font-bold text-sky-300">
              <span>百里基地 自衛隊司令官</span>
              <span className="font-mono-num">
                {hud.warState.jsdfCommanderHp}/{hud.warState.jsdfCommanderMaxHp}
              </span>
            </div>
            <div className="h-1.5 bg-slate-800 rounded-full mt-1 overflow-hidden">
              <div
                className="h-full bg-sky-500"
                style={{
                  width: `${Math.round(
                    (hud.warState.jsdfCommanderHp / Math.max(1, hud.warState.jsdfCommanderMaxHp)) *
                      100,
                  )}%`,
                }}
              />
            </div>
          </div>
        )}

      {/* Special Encounter Arena HUD: Maze Chase / Cover Shootout / 1v1 Fighting Duel */}
      {hud.arenaHud?.encounterType === 'maze_chase' && hud.arenaHud.maze && (
        <div
          data-testid="arena-hud-maze"
          className="fixed top-20 sm:top-4 left-1/2 -translate-x-1/2 z-20 pointer-events-none w-[290px] sm:w-[400px] bg-slate-950/92 border border-sky-500/70 rounded-lg px-3 py-2 shadow-xl space-y-1.5"
        >
          <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
            <span className="text-sky-300 truncate">{hud.arenaHud.title}</span>
            <span
              className={`px-1.5 py-0.5 rounded font-mono-num text-[10px] shrink-0 border ${
                hud.arenaHud.maze.stalkerState === 'chase'
                  ? 'bg-rose-950 border-rose-500 text-rose-300'
                  : hud.arenaHud.maze.stalkerState === 'search'
                    ? 'bg-amber-950 border-amber-500 text-amber-300'
                    : hud.arenaHud.maze.stalkerState === 'stunned'
                      ? 'bg-sky-950 border-sky-400 text-sky-300'
                      : 'bg-slate-900 border-slate-600 text-slate-300'
              }`}
            >
              {hud.arenaHud.maze.stalkerState === 'chase'
                ? `追跡中 ${hud.arenaHud.maze.stalkerDistanceMeters}m`
                : hud.arenaHud.maze.stalkerState === 'search'
                  ? `予測追跡中 ${hud.arenaHud.maze.stalkerDistanceMeters}m`
                  : hud.arenaHud.maze.stalkerState === 'stunned'
                    ? `スタン中 ${hud.arenaHud.maze.stalkerDistanceMeters}m`
                    : `巡回中 ${hud.arenaHud.maze.stalkerDistanceMeters}m`}
            </span>
          </div>
          <div className="text-xs font-bold text-amber-300">{hud.arenaHud.objectiveText}</div>
          <div className="grid grid-cols-3 gap-1.5 text-[10px] font-mono-num">
            <div
              className={`px-2 py-1 rounded border text-center ${
                hud.arenaHud.maze.keysCollected >= hud.arenaHud.maze.totalKeys
                  ? 'bg-emerald-950 border-emerald-500 text-emerald-300'
                  : hud.arenaHud.maze.keysCollected > 0
                    ? 'bg-amber-950 border-amber-500 text-amber-300'
                    : 'bg-slate-900 border-slate-700 text-slate-400'
              }`}
            >
              鍵: {hud.arenaHud.maze.keysCollected}/{hud.arenaHud.maze.totalKeys}
            </div>
            <div
              className={`px-2 py-1 rounded border text-center ${
                hud.arenaHud.maze.breakersActivated >= hud.arenaHud.maze.totalBreakers
                  ? 'bg-emerald-950 border-emerald-500 text-emerald-300'
                  : 'bg-slate-900 border-slate-700 text-amber-300'
              }`}
            >
              ブレーカー: {hud.arenaHud.maze.breakersActivated}/{hud.arenaHud.maze.totalBreakers}
            </div>
            <div
              className={`px-2 py-1 rounded border text-center ${
                hud.arenaHud.maze.terminalUnlocked
                  ? 'bg-emerald-950 border-emerald-500 text-emerald-300'
                  : 'bg-slate-900 border-slate-700 text-slate-400'
              }`}
            >
              端末: {hud.arenaHud.maze.terminalUnlocked ? '解錠済' : 'ロック'}
            </div>
          </div>
        </div>
      )}

      {hud.arenaHud?.encounterType === 'cover_shootout' && hud.arenaHud.cover && (
        <div
          data-testid="arena-hud-shootout"
          className="fixed top-20 sm:top-4 left-1/2 -translate-x-1/2 z-20 pointer-events-none w-[280px] sm:w-[390px] bg-slate-950/92 border border-amber-500/75 rounded-lg px-3 py-2 shadow-xl space-y-1"
        >
          <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
            <span className="text-amber-300 truncate">{hud.arenaHud.title}</span>
            <span className="font-mono-num text-rose-300 shrink-0">
              敵残存 {hud.arenaHud.cover.enemiesRemaining}/{hud.arenaHud.cover.totalEnemies}
            </span>
          </div>
          <div className="text-xs text-slate-200">{hud.arenaHud.objectiveText}</div>
          <div className="flex items-center justify-between gap-2 text-[10px]">
            <span className={hud.isCrouching ? 'text-cyan-300 font-bold' : 'text-slate-400'}>
              {hud.isCrouching ? '姿勢: しゃがみ中 [X/Ctrlで解除]' : '姿勢: 立ち状態 [X/Ctrlでしゃがみ]'}
            </span>
            {hud.arenaHud.cover.inCoverProtected && (
              <span
                data-testid="cover-protection-badge"
                className="px-1.5 py-0.5 rounded bg-emerald-950 border border-emerald-400 text-emerald-300 font-bold"
              >
                遮蔽物で弾回避中
              </span>
            )}
          </div>
        </div>
      )}

      {hud.arenaHud?.encounterType === 'duel_1v1' && hud.arenaHud.duel && (
        <div
          data-testid="arena-hud-duel"
          className="fixed top-16 sm:top-3 left-1/2 -translate-x-1/2 z-20 pointer-events-none w-[94vw] max-w-[680px] bg-slate-950/92 border border-amber-500/75 rounded-lg px-3 py-2 shadow-2xl space-y-1.5"
        >
          <div className="flex items-center justify-between text-[10px] font-mono-num text-amber-400 font-bold">
            <span>{hud.arenaHud.title}</span>
            <span>{hud.arenaHud.objectiveText}</span>
          </div>
          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 sm:gap-3">
            {/* Player Fighting Bar */}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px] font-bold text-sky-300">
                <span>{active.name}</span>
                <span className="font-mono-num">
                  {Math.round(hud.arenaHud.duel.playerHp)}/{hud.arenaHud.duel.playerMaxHp}
                </span>
              </div>
              <div className="h-2.5 bg-slate-800 rounded-sm overflow-hidden border border-slate-700">
                <div
                  className="h-full bg-sky-400 transition-all"
                  style={{
                    width: `${Math.round((hud.arenaHud.duel.playerHp / Math.max(1, hud.arenaHud.duel.playerMaxHp)) * 100)}%`,
                  }}
                />
              </div>
              <div className="grid grid-cols-2 gap-1 text-[9px] font-mono-num">
                <div className="h-1 bg-slate-800 overflow-hidden">
                  <div className="h-full bg-amber-400" style={{ width: `${hud.arenaHud.duel.playerGuard}%` }} />
                </div>
                <div className="h-1 bg-slate-800 overflow-hidden">
                  <div className="h-full bg-emerald-400" style={{ width: `${hud.arenaHud.duel.playerStamina}%` }} />
                </div>
              </div>
            </div>

            <div className="px-2 py-1 rounded bg-slate-900 border border-amber-500/60 font-display font-black text-xs text-amber-300">
              VS
            </div>

            {/* Boss Fighting Bar */}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px] font-bold text-rose-300">
                <span className="truncate">{hud.arenaHud.duel.bossName}</span>
                <span className="font-mono-num shrink-0 ml-1">
                  {Math.round(hud.arenaHud.duel.bossHp)}/{hud.arenaHud.duel.bossMaxHp}
                </span>
              </div>
              <div className="h-2.5 bg-slate-800 rounded-sm overflow-hidden border border-slate-700">
                <div
                  className="h-full bg-rose-500 transition-all ml-auto"
                  style={{
                    width: `${Math.round((hud.arenaHud.duel.bossHp / Math.max(1, hud.arenaHud.duel.bossMaxHp)) * 100)}%`,
                  }}
                />
              </div>
              <div className="flex items-center justify-between text-[9px] font-mono-num text-slate-300">
                <span>GUARD {hud.arenaHud.duel.bossGuard}%</span>
                {hud.arenaHud.duel.bossTelegraphText && (
                  <span className="text-rose-400 font-bold animate-pulse">
                    {hud.arenaHud.duel.bossTelegraphText}
                  </span>
                )}
              </div>
            </div>
          </div>
          {hud.arenaHud.duel.bannerText && (
            <div className="text-center text-xs font-display font-black tracking-widest text-amber-300 bg-rose-950/90 border border-rose-500/70 rounded py-0.5">
              {hud.arenaHud.duel.bannerText}
            </div>
          )}
        </div>
      )}

      {/* Transient Toast Banner (positioned cleanly below top bar / arena HUDs on all viewports) */}
      {hud.toastMessage && (
        <div className="fixed top-52 sm:top-52 left-1/2 -translate-x-1/2 z-30 pointer-events-none max-w-[92vw] sm:max-w-[540px]">
          <div className="px-3.5 py-1.5 rounded-lg bg-slate-950/90 border border-sky-500/60 text-[11px] sm:text-xs font-semibold text-white shadow-lg truncate">
            {hud.toastMessage}
          </div>
        </div>
      )}

      {/* Contextual Interact Prompt */}
      {hud.nearbyPrompt && (
        <div className="fixed bottom-40 sm:bottom-36 left-1/2 -translate-x-1/2 z-20 pointer-events-auto">
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onInteract();
            }}
            className="px-4 py-2 sm:px-5 sm:py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 border border-emerald-300 text-white font-display font-bold text-xs sm:text-sm shadow-xl cursor-pointer whitespace-nowrap"
          >
            [E] {hud.nearbyPrompt.label}
            {hud.nearbyPrompt.subLabel ? ` · ${hud.nearbyPrompt.subLabel}` : ''}
          </button>
        </div>
      )}

      {/* Bottom Row: Left (Virtual Stick + Vitals) & Right (Combat + Transform + Switch + Vehicle) */}
      <div className="flex items-end justify-between gap-2 pb-2 sm:pb-0">
        {/* Bottom-Left: Virtual Analog Stick + Protagonist Vitals */}
        <div className="flex items-end gap-3.5 shrink-0">
          <VirtualJoystick onChange={onStickChange} />

          {!isDuelArena && (
            <div className="hidden sm:flex flex-col gap-1.5 bg-slate-950/85 border border-slate-700/80 rounded-xl px-3 py-2.5 min-w-[195px]">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-white">{active.name}</span>
                <span className="text-[10px] font-semibold text-rose-400">
                  {hud.relationshipStage}
                </span>
              </div>
              <div className="space-y-0.5">
                <div className="flex justify-between text-[10px] font-mono-num text-slate-300">
                  <span>HP</span>
                  <span>{Math.round(active.hp)}</span>
                </div>
                <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-emerald-500"
                    style={{ width: `${Math.round((active.hp / active.maxHp) * 100)}%` }}
                  />
                </div>
              </div>
              <div className="space-y-0.5">
                <div className="flex justify-between text-[10px] font-mono-num text-slate-300">
                  <span>{active.isTransformed ? '変身中!' : '変身ゲージ'}</span>
                  <span>{Math.round(active.transformEnergy)}%</span>
                </div>
                <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className={`h-full ${active.isTransformed ? 'bg-amber-400' : 'bg-sky-400'}`}
                    style={{ width: `${Math.round(active.transformEnergy)}%` }}
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Bottom-Right: Vehicle Telemetry + Weapon Slots + Touch Action Buttons */}
        <div className="flex flex-col items-end gap-1.5 pointer-events-auto min-w-0">
          {hud.inVehicle.active && (
            <div className="bg-slate-950/85 border border-slate-700 rounded-lg px-2.5 py-1.5 text-right font-mono-num min-w-[165px]">
              <div className="text-[11px] sm:text-xs font-bold text-sky-400 truncate max-w-[200px]">
                {hud.inVehicle.name}
              </div>
              <div className="text-[11px] sm:text-xs text-white">
                {hud.inVehicle.speedKmh} km/h · 燃料 {hud.inVehicle.fuel}%
                {isAir ? ` · 高度 ${hud.inVehicle.altitude}m` : ''}
              </div>
              <div className="mt-1 space-y-0.5">
                <div className="flex justify-between text-[10px] text-slate-300">
                  <span>
                    {hud.inVehicle.kind === 'bomber'
                      ? '爆弾投下可能'
                      : hud.inVehicle.kind === 'battleship' || hud.inVehicle.kind === 'jmsdf_ship'
                        ? '主砲砲撃可能'
                        : '車載銃撃可能'}
                  </span>
                  <span>
                    耐久 {hud.inVehicle.hp}/{hud.inVehicle.maxHp}
                  </span>
                </div>
                <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className={`h-full ${
                      hud.inVehicle.hp / Math.max(1, hud.inVehicle.maxHp) < 0.35
                        ? 'bg-rose-500'
                        : hud.inVehicle.hp / Math.max(1, hud.inVehicle.maxHp) < 0.7
                          ? 'bg-amber-400'
                          : 'bg-sky-400'
                    }`}
                    style={{
                      width: `${Math.round(
                        (hud.inVehicle.hp / Math.max(1, hud.inVehicle.maxHp)) * 100,
                      )}%`,
                    }}
                  />
                </div>
              </div>
              {isAir && (
                <div className="mt-1 space-y-0.5">
                  <div className="flex justify-between text-[10px]">
                    <span className={hud.inVehicle.boostActive ? 'text-amber-300 font-bold' : 'text-cyan-300'}>
                      {hud.inVehicle.boostActive ? 'ブースト稼働中 (6倍速)' : 'ブースト待機 [B]'}
                    </span>
                    <span className="text-cyan-300 font-bold">∞</span>
                  </div>
                  <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className={`h-full w-full ${
                        hud.inVehicle.boostActive
                          ? 'bg-gradient-to-r from-cyan-400 via-sky-300 to-amber-400'
                          : 'bg-cyan-500/75'
                      }`}
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Weapon Slots (hidden during 1v1 melee duel) */}
          {!isDuelArena && (
            <div className="flex flex-wrap justify-end items-center gap-1">
              {hud.carriedWeapons.map((wid, idx) => {
                const selected = hud.equippedWeapon === wid;
                return (
                  <button
                    key={wid}
                    type="button"
                    tabIndex={-1}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onSelectWeaponSlot(idx);
                    }}
                    className={`px-2 py-0.5 sm:py-1 rounded text-[10px] sm:text-[11px] font-semibold border cursor-pointer whitespace-nowrap ${
                      selected
                        ? 'bg-sky-600 border-sky-300 text-white'
                        : 'bg-slate-950/85 border-slate-700 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    {idx + 1}. {WEAPONS[wid].jpName.slice(0, 6)}
                  </button>
                );
              })}
            </div>
          )}

          {/* Primary Action Pad: Fighting Controls during 1v1 Duel OR Standard Combat/Vehicle Pad */}
          {isDuelArena ? (
            <div
              data-testid="duel-action-pad"
              className="grid grid-cols-2 sm:flex items-center gap-1.5"
            >
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onDuelMove('light');
                }}
                className="h-11 sm:h-12 px-3 rounded-lg bg-sky-700 hover:bg-sky-600 border border-sky-400 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                [Space] 弱連撃
              </button>
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onDuelMove('heavy');
                }}
                className="h-11 sm:h-12 px-3 rounded-lg bg-rose-700 hover:bg-rose-600 border border-rose-400 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                [Q] 強打・崩し
              </button>
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onDuelMove('guard');
                }}
                className="h-11 sm:h-12 px-3 rounded-lg bg-amber-600 hover:bg-amber-500 border border-amber-300 text-slate-950 text-xs font-extrabold cursor-pointer whitespace-nowrap"
              >
                [Shift] パリィ/盾
              </button>
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onDuelMove('dodge');
                }}
                className="h-11 sm:h-12 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-500 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                [F] 回避ステップ
              </button>
            </div>
          ) : (
            <div className="flex items-end gap-1.5 sm:gap-2">
              {isAir && (
                <div className="flex flex-col gap-1">
                  <button
                    type="button"
                    tabIndex={-1}
                    aria-label="飛行ブースト6倍速切替"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onToggleBoost();
                    }}
                    className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap ${
                      hud.inVehicle.boostActive
                        ? 'bg-amber-500 border-amber-200 text-slate-950 shadow-lg'
                        : 'bg-cyan-700 hover:bg-cyan-600 border-cyan-300 text-white'
                    }`}
                  >
                    <Zap className="w-3 h-3" />
                    {hud.inVehicle.boostActive ? '6倍速 ON' : 'ブースト6x'}
                  </button>
                  <button
                    type="button"
                    tabIndex={-1}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      onVehicleVertical(1);
                    }}
                    onPointerUp={() => onVehicleVertical(0)}
                    onPointerLeave={() => onVehicleVertical(0)}
                    className="px-2.5 py-1 rounded-lg bg-sky-700 text-white text-[11px] font-bold cursor-pointer"
                  >
                    ▲上昇
                  </button>
                  <button
                    type="button"
                    tabIndex={-1}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      onVehicleVertical(-1);
                    }}
                    onPointerUp={() => onVehicleVertical(0)}
                    onPointerLeave={() => onVehicleVertical(0)}
                    className="px-2.5 py-1 rounded-lg bg-slate-800 text-white text-[11px] font-bold cursor-pointer"
                  >
                    ▼下降
                  </button>
                </div>
              )}

              <div className="grid grid-cols-2 sm:flex items-center gap-1 sm:gap-2">
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onSwitchProtagonist();
                  }}
                  className="h-9 sm:h-12 px-2 sm:px-3 rounded-lg sm:rounded-xl bg-slate-900/90 border border-slate-600 text-[11px] sm:text-xs font-bold text-white hover:bg-slate-800 flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <RefreshCw className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-sky-400" />
                  切替
                </button>

                <button
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onToggleFocus();
                  }}
                  className={`h-9 sm:h-12 px-2 sm:px-3 rounded-lg sm:rounded-xl border text-[11px] sm:text-xs font-bold flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap ${
                    hud.focusActive
                      ? 'bg-indigo-600 border-indigo-300 text-white'
                      : 'bg-slate-900/90 border-slate-600 text-slate-200 hover:bg-slate-800'
                  }`}
                >
                  <Eye className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                  Focus
                </button>

                <button
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onToggleTransform();
                  }}
                  className={`h-9 sm:h-12 px-2 sm:px-3 rounded-lg sm:rounded-xl border text-[11px] sm:text-xs font-bold flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap ${
                    active.isTransformed
                      ? 'bg-amber-500 border-amber-200 text-slate-950'
                      : 'bg-slate-900/90 border-amber-500/60 text-amber-300 hover:bg-slate-800'
                  }`}
                >
                  <Sparkles className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                  変身
                </button>

                {!hud.inVehicle.active && (
                  <button
                    type="button"
                    tabIndex={-1}
                    aria-pressed={hud.isCrouching}
                    aria-label="しゃがみ切替"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onToggleCrouch();
                    }}
                    className={`h-9 sm:h-12 px-2 sm:px-3 rounded-lg sm:rounded-xl border text-[11px] sm:text-xs font-bold flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap ${
                      hud.isCrouching
                        ? 'bg-cyan-600 border-cyan-300 text-white shadow-lg'
                        : 'bg-slate-900/90 border-slate-600 text-slate-200 hover:bg-slate-800'
                    }`}
                  >
                    {hud.isCrouching ? 'しゃがみ中' : '[X] しゃがみ'}
                  </button>
                )}

                <button
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onToggleVehicle();
                  }}
                  className="h-9 sm:h-12 px-2 sm:px-3 rounded-lg sm:rounded-xl bg-slate-900/90 border border-slate-600 text-[11px] sm:text-xs font-bold text-white hover:bg-slate-800 flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <Car className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-emerald-400" />
                  {hud.inVehicle.active ? '降車' : '搭乗'}
                </button>
              </div>

              {/* Holdable + Draggable Shoot Button (Simultaneous camera rotation + firing on right screen) */}
              <button
                type="button"
                tabIndex={-1}
                aria-label={hud.manualAimOnly ? '手動照準射撃' : '連射オートエイム射撃'}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  shootDragRef.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
                  try {
                    e.currentTarget.setPointerCapture(e.pointerId);
                  } catch {
                    // Ignore
                  }
                  onFireChange(true);
                }}
                onPointerMove={(e) => {
                  const drag = shootDragRef.current;
                  if (!drag || drag.id !== e.pointerId) return;
                  e.stopPropagation();
                  const dx = e.clientX - drag.x;
                  const dy = e.clientY - drag.y;
                  drag.x = e.clientX;
                  drag.y = e.clientY;
                  if (dx !== 0 || dy !== 0) {
                    onCameraSwipe(dx, dy);
                  }
                }}
                onPointerUp={(e) => {
                  e.stopPropagation();
                  if (shootDragRef.current?.id === e.pointerId) {
                    shootDragRef.current = null;
                  }
                  try {
                    e.currentTarget.releasePointerCapture(e.pointerId);
                  } catch {
                    // Ignore
                  }
                  onFireChange(false);
                }}
                onPointerCancel={(e) => {
                  if (shootDragRef.current?.id === e.pointerId) {
                    shootDragRef.current = null;
                  }
                  onFireChange(false);
                }}
                className="w-16 h-16 sm:w-[74px] sm:h-[74px] shrink-0 rounded-full bg-rose-600 hover:bg-rose-500 active:scale-95 border-2 border-rose-300 text-white font-display font-extrabold text-[11px] shadow-xl flex flex-col items-center justify-center cursor-pointer touch-none"
              >
                <Crosshair className="w-5 h-5" />
                <span>{hud.manualAimOnly ? '手動射撃' : '連射'}</span>
                {hud.manualAimOnly && (
                  <span className="text-[8px] font-normal text-rose-100 leading-none mt-0.5">
                    移動で照準
                  </span>
                )}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
