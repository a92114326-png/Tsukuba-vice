import React, { useMemo, useState } from 'react';
import {
  Anchor,
  Compass,
  Crosshair,
  Flag,
  MapPin,
  Plane,
  Shield,
  Swords,
  Users,
  X,
} from 'lucide-react';
import { BRANCH_DEPLOY_COST, NATION_DEFS } from '../game/nationWarSystem';
import {
  ForceCommandOrder,
  GameHudSnapshot,
  MilitaryAssignment,
  MilitaryBranch,
  NationId,
  NationRuntimeState,
  NationStatus,
} from '../game/types';

interface WarDashboardModalProps {
  hud: GameHudSnapshot;
  onClose: () => void;
  onDeclareWar: (id: NationId) => void;
  onRecruitAlly: (id: NationId) => void;
  onDeployBranch: (id: NationId, branch: 'army' | 'navy' | 'air') => void;
  onSetRespawnNation: (id: NationId) => void;
  onCeasefireAll: () => void;
  onSetForceOrder: (order: ForceCommandOrder) => void;
  onSetBranchAssignment: (branch: MilitaryBranch, assignment: MilitaryAssignment) => void;
  onToggleAutoWar: () => void;
}

const STATUS_META: Record<
  NationStatus,
  { label: string; color: string; badgeClass: string }
> = {
  player_controlled: {
    label: '直轄統治',
    color: '#38bdf8',
    badgeClass: 'bg-sky-950 border-sky-400/70 text-sky-300',
  },
  allied: {
    label: '味方同盟',
    color: '#10b981',
    badgeClass: 'bg-emerald-950 border-emerald-400/70 text-emerald-300',
  },
  surrendered: {
    label: '降伏・編入可',
    color: '#fbbf24',
    badgeClass: 'bg-amber-950 border-amber-400/70 text-amber-300',
  },
  at_war: {
    label: '交戦中',
    color: '#ef4444',
    badgeClass: 'bg-rose-950 border-rose-400/80 text-rose-300',
  },
  enemy_ally: {
    label: '敵防衛同盟',
    color: '#f97316',
    badgeClass: 'bg-orange-950 border-orange-400/80 text-orange-300',
  },
  neutral: {
    label: '中立',
    color: '#64748b',
    badgeClass: 'bg-slate-900 border-slate-600 text-slate-300',
  },
};

export const WarDashboardModal: React.FC<WarDashboardModalProps> = ({
  hud,
  onClose,
  onDeclareWar,
  onRecruitAlly,
  onDeployBranch,
  onSetRespawnNation,
  onCeasefireAll,
  onSetForceOrder,
  onSetBranchAssignment,
  onToggleAutoWar,
}) => {
  const { dashboard } = hud.warState;
  const [selectedId, setSelectedId] = useState<NationId>(
    dashboard.activeTargetNationId ?? 'arcadia',
  );

  const selectedNation: NationRuntimeState = useMemo(() => {
    return (
      dashboard.nations.find((n) => n.id === selectedId) ??
      dashboard.nations[0]
    );
  }, [dashboard.nations, selectedId]);

  const selectedDef = useMemo(
    () => NATION_DEFS.find((d) => d.id === selectedNation.id) ?? NATION_DEFS[0],
    [selectedNation.id],
  );

  const conqueredCount = dashboard.nations.filter((n) => n.conquered).length;
  const respawnNation =
    dashboard.nations.find((n) => n.id === dashboard.respawnNationId) ??
    dashboard.nations[0];
  const friendlyNations = useMemo(
    () => dashboard.nations.filter((n) => n.status === 'player_controlled' || n.status === 'allied'),
    [dashboard.nations],
  );
  const attackableNations = useMemo(
    () => dashboard.nations.filter((n) => n.status !== 'player_controlled' && n.status !== 'allied'),
    [dashboard.nations],
  );
  const defaultFriendlyId: NationId = friendlyNations[0]?.id ?? dashboard.respawnNationId;
  const defaultEnemyId: NationId =
    dashboard.activeTargetNationId ?? attackableNations[0]?.id ?? 'arcadia';

  const maxForceTotal = useMemo(() => {
    return Math.max(
      1,
      ...dashboard.nations.map((n) => n.army + n.navy * 2 + n.air * 2),
    );
  }, [dashboard.nations]);

  // SVG Territory History Trend polyline builder
  const historyPoints = useMemo(() => {
    const pts = dashboard.history;
    const width = 340;
    const height = 112;
    const padX = 8;
    const padY = 10;
    const usableW = width - padX * 2;
    const usableH = height - padY * 2;
    const count = Math.max(1, pts.length - 1);

    const coords = pts.map((p, idx) => {
      const x = padX + (pts.length === 1 ? usableW / 2 : (idx / count) * usableW);
      const yOf = (val: number) =>
        padY + (1 - Math.max(0, Math.min(100, val)) / 100) * usableH;
      return {
        x,
        yp: yOf(p.playerPct),
        ye: yOf(p.enemyPct),
        yn: yOf(p.neutralPct),
      };
    });

    return {
      width,
      height,
      coords,
      playerLine: coords.map((c) => `${c.x.toFixed(1)},${c.yp.toFixed(1)}`).join(' '),
      enemyLine: coords.map((c) => `${c.x.toFixed(1)},${c.ye.toFixed(1)}`).join(' '),
      neutralLine: coords.map((c) => `${c.x.toFixed(1)},${c.yn.toFixed(1)}`).join(' '),
      latest: pts[pts.length - 1] ?? {
        label: '開戦前',
        playerPct: 0,
        enemyPct: 0,
        neutralPct: 100,
        playerPower: 0,
        enemyPower: 0,
      },
    };
  }, [dashboard.history]);

  // Deduplicated undirected enemy alliance edges for the tactical map
  const allianceEdges = useMemo(() => {
    const seen = new Set<string>();
    const edges: { from: NationRuntimeState; to: NationRuntimeState }[] = [];
    for (const n of dashboard.nations) {
      for (const allyId of n.alliedWith) {
        const key = [n.id, allyId].sort().join('_');
        if (seen.has(key)) continue;
        seen.add(key);
        const other = dashboard.nations.find((x) => x.id === allyId);
        if (other) edges.push({ from: n, to: other });
      }
    }
    return edges;
  }, [dashboard.nations]);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-2 sm:p-4 bg-slate-950/85">
      <div
        role="dialog"
        aria-label="戦況ダッシュボード・統合軍司令部"
        className="w-full max-w-6xl max-h-[94vh] bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Top Command Header */}
        <div className="px-4 py-3 bg-slate-950 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Flag className="w-4 h-4 text-amber-400 shrink-0" />
              <h2 className="font-display font-extrabold text-sm sm:text-base text-white truncate">
                戦況ダッシュボード・世界12カ国 統合軍司令部
              </h2>
            </div>
            <p className="text-[11px] text-slate-400 font-mono-num mt-0.5 truncate">
              自軍・同盟: 陸{dashboard.playerCoalitionForce.army} 海
              {dashboard.playerCoalitionForce.navy} 空
              {dashboard.playerCoalitionForce.air} · 連合財力 ¥
              {dashboard.playerCoalitionTreasury.toLocaleString()} · 生産力{' '}
              {dashboard.playerCoalitionProduction} · 占領 {conqueredCount}/12
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ['attack_tsukuba', '総攻撃'],
                ['escort_player', 'プレイヤー護衛'],
                ['defend_empire', '本土防衛'],
              ] as const
            ).map(([ord, label]) => (
              <button
                key={ord}
                type="button"
                onClick={() => onSetForceOrder(ord)}
                className={`px-2 py-1 rounded text-[11px] font-bold border cursor-pointer ${
                  hud.warState.commandOrder === ord
                    ? 'bg-amber-500 border-amber-200 text-slate-950'
                    : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {label}
              </button>
            ))}

            <button
              type="button"
              onClick={onToggleAutoWar}
              className={`px-2 py-1 rounded text-[11px] font-bold border cursor-pointer ${
                hud.warState.autoWarEnabled
                  ? 'bg-emerald-700 border-emerald-400 text-white'
                  : 'bg-slate-800 border-slate-600 text-slate-300'
              }`}
            >
              自動開戦 {hud.warState.autoWarEnabled ? 'ON' : 'OFF'}
            </button>

            <button
              type="button"
              onClick={onCeasefireAll}
              className="px-2.5 py-1 rounded text-[11px] font-bold bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 cursor-pointer"
            >
              全戦線停戦
            </button>

            <button
              type="button"
              aria-label="戦況ダッシュボードを閉じる"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-4">
          {dashboard.warOutcome !== 'ongoing' && (
            <div
              className={`rounded-xl px-4 py-2.5 border text-xs sm:text-sm font-bold flex items-center justify-between ${
                dashboard.warOutcome === 'player_victorious'
                  ? 'bg-emerald-950/90 border-emerald-400 text-emerald-200'
                  : 'bg-rose-950/90 border-rose-400 text-rose-200'
              }`}
            >
              <span>
                {dashboard.warOutcome === 'player_victorious'
                  ? '世界12カ国を統一！完全制覇を達成しました！'
                  : `敗戦・強制停戦：軍事力(${dashboard.defeatThresholds.minMilitary}未満)または財力(¥${dashboard.defeatThresholds.minTreasury}未満)を下回りました。生産力と財力を回復して再起してください。`}
              </span>
            </div>
          )}

          {/* KPI Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 font-mono-num">
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-2.5">
              <div className="text-[11px] text-slate-400">連合軍 支配率</div>
              <div className="text-lg font-extrabold text-sky-400">
                {historyPoints.latest.playerPct.toFixed(1)}%
              </div>
              <div className="text-[10px] text-slate-500">
                戦力指数 {historyPoints.latest.playerPower}
              </div>
            </div>
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-2.5">
              <div className="text-[11px] text-slate-400">敵同盟 支配率</div>
              <div className="text-lg font-extrabold text-rose-400">
                {historyPoints.latest.enemyPct.toFixed(1)}%
              </div>
              <div className="text-[10px] text-slate-500">
                戦力指数 {historyPoints.latest.enemyPower}
              </div>
            </div>
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-2.5">
              <div className="text-[11px] text-slate-400">連合 財力 / 生産力</div>
              <div className="text-base font-extrabold text-emerald-400">
                ¥{dashboard.playerCoalitionTreasury.toLocaleString()}
              </div>
              <div className="text-[10px] text-amber-300">
                10秒毎に生産力+{dashboard.playerCoalitionProduction}→財力 · 敗戦基準 軍&lt;
                {dashboard.defeatThresholds.minMilitary}/¥{dashboard.defeatThresholds.minTreasury}
              </div>
            </div>
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-2.5">
              <div className="text-[11px] text-slate-400">中立領土</div>
              <div className="text-lg font-extrabold text-slate-200">
                {historyPoints.latest.neutralPct.toFixed(1)}%
              </div>
              <div className="text-[10px] text-slate-500">
                全領土 {Math.round(dashboard.worldExtentMeters / 1000)}km ワールド
              </div>
            </div>
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-2.5">
              <div className="text-[11px] text-slate-400">占拠首都・復活地</div>
              <div className="text-sm font-extrabold text-amber-300 truncate">
                {respawnNation.capitalName}
              </div>
              <div className="text-[10px] text-slate-500">
                占領済み {conqueredCount} / 12 国家
              </div>
            </div>
          </div>

          {/* Per-Branch Military Assignment Panel */}
          <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-bold text-white flex items-center gap-1.5">
                <Swords className="w-4 h-4 text-amber-400" />
                陸軍・海軍・空軍 個別作戦割り振り（護衛 / 自国・味方防衛 / 敵国攻撃）
              </span>
              <span className="text-[10px] text-slate-400 font-mono-num">
                兵力は初期固定・増強コスト: 陸¥{BRANCH_DEPLOY_COST.army.treasuryCost} 海¥
                {BRANCH_DEPLOY_COST.navy.treasuryCost} 空¥{BRANCH_DEPLOY_COST.air.treasuryCost}
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
              {(
                [
                  ['army', '陸軍（戦車・歩兵）', 'text-emerald-400', Crosshair],
                  ['navy', '海軍（戦艦・空母）', 'text-sky-400', Anchor],
                  ['air', '空軍（戦闘機・爆撃機）', 'text-amber-400', Plane],
                ] as const
              ).map(([branch, title, colorCls, Icon]) => {
                const assign = dashboard.branchAssignments[branch];
                const dropdownNations =
                  assign.mode === 'defend_nation'
                    ? friendlyNations.length > 0
                      ? friendlyNations
                      : dashboard.nations
                    : attackableNations.length > 0
                      ? attackableNations
                      : dashboard.nations;

                return (
                  <div
                    key={branch}
                    className="bg-slate-900/80 border border-slate-800 rounded-lg p-2 space-y-1.5"
                  >
                    <div className={`text-xs font-bold flex items-center gap-1.5 ${colorCls}`}>
                      <Icon className="w-3.5 h-3.5" />
                      {title}
                    </div>
                    <div className="grid grid-cols-3 gap-1">
                      <button
                        type="button"
                        onClick={() => onSetBranchAssignment(branch, { mode: 'escort_player' })}
                        className={`py-1 px-1 rounded text-[10px] font-bold border cursor-pointer ${
                          assign.mode === 'escort_player'
                            ? 'bg-amber-500 border-amber-200 text-slate-950'
                            : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
                        }`}
                      >
                        護衛
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onSetBranchAssignment(branch, {
                            mode: 'defend_nation',
                            nationId: defaultFriendlyId,
                          })
                        }
                        className={`py-1 px-1 rounded text-[10px] font-bold border cursor-pointer ${
                          assign.mode === 'defend_nation'
                            ? 'bg-sky-600 border-sky-300 text-white'
                            : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
                        }`}
                      >
                        味方防衛
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onSetBranchAssignment(branch, {
                            mode: 'attack_nation',
                            nationId: defaultEnemyId,
                          })
                        }
                        className={`py-1 px-1 rounded text-[10px] font-bold border cursor-pointer ${
                          assign.mode === 'attack_nation'
                            ? 'bg-rose-600 border-rose-300 text-white'
                            : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
                        }`}
                      >
                        攻撃指定
                      </button>
                    </div>
                    {assign.mode !== 'escort_player' && (
                      <select
                        aria-label={`${title} 配置対象国家`}
                        value={assign.nationId}
                        onChange={(e) => {
                          const nationId = e.target.value as NationId;
                          onSetBranchAssignment(
                            branch,
                            assign.mode === 'defend_nation'
                              ? { mode: 'defend_nation', nationId }
                              : { mode: 'attack_nation', nationId },
                          );
                        }}
                        className="w-full rounded bg-slate-950 border border-slate-700 px-2 py-1 text-[11px] text-white"
                      >
                        {dropdownNations.map((dn) => (
                          <option key={dn.id} value={dn.id}>
                            {dn.jpName.split('（')[0]} ({dn.capitalName})
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Main Grid: Tactical Map + Analytics & Selected Inspector */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
            {/* Tactical Archipelago Map (7 cols) */}
            <div className="lg:col-span-7 bg-slate-950 border border-slate-800 rounded-xl p-3 flex flex-col gap-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-white flex items-center gap-1.5">
                  <Compass className="w-4 h-4 text-sky-400" />
                  27km×27km ワールド世界 戦線・支配地域マップ
                </span>
                <span className="text-[11px] font-mono-num text-slate-400">
                  クリックで国家選択 · 戦線矢印 {dashboard.frontlines.length}本
                </span>
              </div>

              <div className="w-full rounded-lg overflow-hidden border border-slate-800 bg-[#04182b]">
                <svg
                  viewBox="-13500 -12800 27200 26400"
                  className="w-full h-[270px] sm:h-[320px] block"
                  aria-label="世界12カ国 戦況マップ"
                >
                  <defs>
                    <marker
                      id="arrow-player"
                      viewBox="0 0 10 10"
                      refX="8"
                      refY="5"
                      markerWidth="5"
                      markerHeight="5"
                      orient="auto-start-reverse"
                    >
                      <path d="M 0 1 L 10 5 L 0 9 z" fill="#38bdf8" />
                    </marker>
                    <marker
                      id="arrow-enemy"
                      viewBox="0 0 10 10"
                      refX="8"
                      refY="5"
                      markerWidth="5"
                      markerHeight="5"
                      orient="auto-start-reverse"
                    >
                      <path d="M 0 1 L 10 5 L 0 9 z" fill="#ef4444" />
                    </marker>
                  </defs>

                  {/* 5km coordinate grid */}
                  {[-10000, -5000, 0, 5000, 10000].map((v) => (
                    <g key={`grid_${v}`}>
                      <line
                        x1={v}
                        y1={-12800}
                        x2={v}
                        y2={13600}
                        stroke="#0f3454"
                        strokeWidth={45}
                      />
                      <line
                        x1={-13500}
                        y1={v}
                        x2={13700}
                        y2={v}
                        stroke="#0f3454"
                        strokeWidth={45}
                      />
                    </g>
                  ))}

                  {/* Enemy Defensive Alliance Links */}
                  {allianceEdges.map(({ from, to }) => (
                    <line
                      key={`ally_${from.id}_${to.id}`}
                      x1={from.centerX}
                      y1={from.centerZ}
                      x2={to.centerX}
                      y2={to.centerZ}
                      stroke="#f97316"
                      strokeWidth={110}
                      strokeDasharray="280 220"
                      opacity={0.75}
                    />
                  ))}

                  {/* Active Frontline Movement Vectors */}
                  {dashboard.frontlines.map((fl) => {
                    const dx = fl.toX - fl.fromX;
                    const dz = fl.toZ - fl.fromZ;
                    const len = Math.hypot(dx, dz) || 1;
                    const shrink = 750;
                    const sx = fl.fromX + (dx / len) * shrink;
                    const sy = fl.fromZ + (dz / len) * shrink;
                    const ex = fl.toX - (dx / len) * shrink;
                    const ey = fl.toZ - (dz / len) * shrink;
                    const isPlayer = fl.attackerSide === 'player';
                    return (
                      <line
                        key={fl.id}
                        x1={sx}
                        y1={sy}
                        x2={ex}
                        y2={ey}
                        stroke={isPlayer ? '#38bdf8' : '#ef4444'}
                        strokeWidth={isPlayer ? 150 : 120}
                        strokeDasharray={isPlayer ? undefined : '260 180'}
                        markerEnd={
                          isPlayer ? 'url(#arrow-player)' : 'url(#arrow-enemy)'
                        }
                        opacity={0.92}
                      />
                    );
                  })}

                  {/* Nation Territories & Capitals */}
                  {dashboard.nations.map((n) => {
                    const def =
                      NATION_DEFS.find((d) => d.id === n.id) ?? NATION_DEFS[0];
                    const meta = STATUS_META[n.status];
                    const isSel = n.id === selectedNation.id;
                    const r = Math.max(760, def.landRadius * 0.85);
                    return (
                      <g
                        key={n.id}
                        className="cursor-pointer"
                        onClick={() => setSelectedId(n.id)}
                      >
                        <circle
                          cx={n.centerX}
                          cy={n.centerZ}
                          r={r}
                          fill={meta.color}
                          fillOpacity={0.28}
                          stroke={isSel ? '#ffffff' : meta.color}
                          strokeWidth={isSel ? 170 : 95}
                        />
                        {n.isRespawnCapital && (
                          <circle
                            cx={n.centerX}
                            cy={n.centerZ}
                            r={r + 240}
                            fill="none"
                            stroke="#facc15"
                            strokeWidth={80}
                            strokeDasharray="180 140"
                          />
                        )}
                        <circle
                          cx={n.centerX}
                          cy={n.centerZ}
                          r={230}
                          fill={n.color}
                          stroke="#0f172a"
                          strokeWidth={70}
                        />
                        <text
                          x={n.id === 'tsukuba' ? n.centerX - 180 : n.id === 'arcadia' ? n.centerX + 260 : n.centerX}
                          y={n.id === 'tsukuba' ? n.centerZ - r - 280 : n.centerZ + r + 520}
                          textAnchor="middle"
                          fill="#f8fafc"
                          fontSize="470"
                          fontWeight="700"
                        >
                          {n.jpName.split('（')[0]} ({n.army + n.navy + n.air})
                        </text>
                      </g>
                    );
                  })}

                  {/* Player Position Marker */}
                  <g>
                    <circle
                      cx={hud.playerPos.x}
                      cy={hud.playerPos.z}
                      r={340}
                      fill="#ffffff"
                      stroke="#0ea5e9"
                      strokeWidth={110}
                    />
                  </g>
                </svg>
              </div>

              <div className="flex flex-wrap items-center gap-3 text-[10px] text-slate-300">
                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-sky-400 inline-block" />
                  直轄統治
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" />
                  味方同盟
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-400 inline-block" />
                  降伏(仲間可)
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-500 inline-block" />
                  交戦中/敵同盟
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-slate-500 inline-block" />
                  中立
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-white border border-sky-400 inline-block" />
                  現在地 ({Math.round(hud.playerPos.x)}, {Math.round(hud.playerPos.z)})
                </span>
              </div>
            </div>

            {/* Right Column: Selected Nation Command + Trend Graph + Diplomatic Log (5 cols) */}
            <div className="lg:col-span-5 flex flex-col gap-3">
              {/* Selected Nation Inspector */}
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-white flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-amber-400" />
                      {selectedNation.jpName}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      首都: {selectedNation.capitalName} · 拠点: {selectedNation.baseName}
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded border text-[10px] font-bold shrink-0 ${
                      STATUS_META[selectedNation.status].badgeClass
                    }`}
                  >
                    {STATUS_META[selectedNation.status].label}
                  </span>
                </div>

                <div className="grid grid-cols-5 gap-1.5 font-mono-num text-center text-[11px]">
                  <div className="bg-slate-900 border border-slate-800 rounded p-1.5">
                    <div className="text-[10px] text-slate-400">陸軍</div>
                    <div className="font-bold text-emerald-400">{selectedNation.army}</div>
                  </div>
                  <div className="bg-slate-900 border border-slate-800 rounded p-1.5">
                    <div className="text-[10px] text-slate-400">海軍</div>
                    <div className="font-bold text-sky-400">{selectedNation.navy}</div>
                  </div>
                  <div className="bg-slate-900 border border-slate-800 rounded p-1.5">
                    <div className="text-[10px] text-slate-400">空軍</div>
                    <div className="font-bold text-amber-400">{selectedNation.air}</div>
                  </div>
                  <div className="bg-slate-900 border border-slate-800 rounded p-1.5">
                    <div className="text-[10px] text-slate-400">財力/生産</div>
                    <div className="font-bold text-emerald-300">
                      ¥{selectedNation.treasury}/{selectedNation.production}
                    </div>
                  </div>
                  <div className="bg-slate-900 border border-slate-800 rounded p-1.5">
                    <div className="text-[10px] text-slate-400">領土</div>
                    <div className="font-bold text-white">{selectedNation.territoryPct}%</div>
                  </div>
                </div>

                <div className="text-[11px] text-slate-300 space-y-0.5">
                  <div>
                    司令官/指導者:{' '}
                    <span className="font-bold text-white">{selectedNation.leaderName}</span>{' '}
                    <span className="font-mono-num text-slate-400">
                      {selectedNation.leaderAlive
                        ? `HP ${selectedNation.leaderHp}/${selectedNation.leaderMaxHp} · ${selectedNation.leaderDistMeters}m`
                        : '撃破/降伏済み'}
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-400 truncate">
                    主力艦隊: {selectedDef.carrierName} / {selectedDef.battleshipNames[0]}
                  </div>
                  <div className="text-[10px] text-slate-400 truncate">
                    都市設備: {selectedDef.towerName} · {selectedDef.trainName} · {selectedDef.highwayName}
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5 pt-1">
                  {(selectedNation.status === 'neutral' ||
                    selectedNation.status === 'at_war' ||
                    selectedNation.status === 'enemy_ally') && (
                    <button
                      type="button"
                      onClick={() => onDeclareWar(selectedNation.id)}
                      className="px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Swords className="w-3.5 h-3.5" />
                      {selectedNation.status === 'neutral' ? '侵攻・開戦' : '総攻撃強化'}
                    </button>
                  )}

                  {selectedNation.status === 'surrendered' && (
                    <button
                      type="button"
                      onClick={() => onRecruitAlly(selectedNation.id)}
                      className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Users className="w-3.5 h-3.5" />
                      仲間に編入（財力・生産力・兵力統合）
                    </button>
                  )}

                  {(selectedNation.status === 'player_controlled' ||
                    selectedNation.status === 'allied') && (
                    <>
                      <button
                        type="button"
                        onClick={() => onDeployBranch(selectedNation.id, 'army')}
                        className="px-2 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white text-[11px] font-bold cursor-pointer"
                      >
                        陸軍増強 (¥{BRANCH_DEPLOY_COST.army.treasuryCost})
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeployBranch(selectedNation.id, 'navy')}
                        className="px-2 py-1.5 rounded-lg bg-sky-700 hover:bg-sky-600 text-white text-[11px] font-bold cursor-pointer"
                      >
                        海軍増強 (¥{BRANCH_DEPLOY_COST.navy.treasuryCost})
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeployBranch(selectedNation.id, 'air')}
                        className="px-2 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-[11px] font-bold cursor-pointer"
                      >
                        空軍増強 (¥{BRANCH_DEPLOY_COST.air.treasuryCost})
                      </button>
                    </>
                  )}

                  {(selectedNation.conquered || selectedNation.id === 'tsukuba') && (
                    <button
                      type="button"
                      onClick={() => onSetRespawnNation(selectedNation.id)}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer ${
                        selectedNation.isRespawnCapital
                          ? 'bg-amber-500 border-amber-200 text-slate-950'
                          : 'bg-slate-800 hover:bg-slate-700 border-slate-600 text-amber-300'
                      }`}
                    >
                      {selectedNation.isRespawnCapital ? '復活首都に設定中' : '復活首都にする'}
                    </button>
                  )}
                </div>
              </div>

              {/* Territory Share History Trend Chart */}
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="font-bold text-white">領土支配率・戦線推移グラフ</span>
                  <span className="text-[10px] font-mono-num text-slate-400">
                    連合 {historyPoints.latest.playerPct}% · 敵 {historyPoints.latest.enemyPct}%
                  </span>
                </div>
                <svg
                  viewBox={`0 0 ${historyPoints.width} ${historyPoints.height}`}
                  className="w-full h-28 bg-slate-900/70 rounded-lg border border-slate-800 block"
                >
                  {[25, 50, 75].map((pct) => {
                    const y = 10 + (1 - pct / 100) * (historyPoints.height - 20);
                    return (
                      <line
                        key={pct}
                        x1={8}
                        y1={y}
                        x2={historyPoints.width - 8}
                        y2={y}
                        stroke="#1e293b"
                        strokeWidth={1}
                      />
                    );
                  })}
                  <polyline
                    fill="none"
                    stroke="#64748b"
                    strokeWidth={1.6}
                    strokeDasharray="3 3"
                    points={historyPoints.neutralLine}
                  />
                  <polyline
                    fill="none"
                    stroke="#f43f5e"
                    strokeWidth={2.2}
                    points={historyPoints.enemyLine}
                  />
                  <polyline
                    fill="none"
                    stroke="#38bdf8"
                    strokeWidth={2.6}
                    points={historyPoints.playerLine}
                  />
                  {historyPoints.coords.map((c, idx) => (
                    <g key={`pt_${idx}`}>
                      <circle cx={c.x} cy={c.ye} r={2.8} fill="#f43f5e" />
                      <circle cx={c.x} cy={c.yp} r={3} fill="#38bdf8" />
                    </g>
                  ))}
                </svg>
                <div className="flex items-center gap-3 text-[10px] text-slate-400 mt-1">
                  <span className="text-sky-400 font-semibold">━ 自軍・同盟 (%)</span>
                  <span className="text-rose-400 font-semibold">━ 敵同盟 (%)</span>
                  <span className="text-slate-400">┄ 中立 (%)</span>
                </div>
              </div>

              {/* Diplomatic & Battle Log */}
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 flex-1">
                <div className="text-xs font-bold text-white mb-1.5">戦況・外交ログ</div>
                <div className="space-y-1 max-h-28 overflow-y-auto pr-1">
                  {dashboard.diplomaticLog.map((msg, i) => (
                    <div
                      key={`${i}_${msg.slice(0, 12)}`}
                      className="text-[11px] text-slate-300 leading-snug border-b border-slate-800/70 pb-1 last:border-none"
                    >
                      {msg}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* All 12 Nations Unified Military Command & Force Graph Table */}
          <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
            <div className="flex items-center justify-between mb-2">
              <div className="text-xs font-bold text-white flex items-center gap-1.5">
                <Shield className="w-4 h-4 text-emerald-400" />
                全12国家 兵力グラフ・統合軍事指揮パネル
              </div>
              <div className="flex items-center gap-3 text-[10px] text-slate-400">
                <span className="flex items-center gap-1">
                  <span className="w-2 h-2 bg-emerald-500 inline-block rounded-sm" /> 陸軍
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-2 h-2 bg-sky-400 inline-block rounded-sm" /> 海軍
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-2 h-2 bg-amber-400 inline-block rounded-sm" /> 空軍
                </span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-[10px] text-slate-400">
                    <th className="py-1.5 pr-2">国家 / 首都</th>
                    <th className="py-1.5 px-2">状態</th>
                    <th className="py-1.5 px-2">兵力バランス (陸/海/空)</th>
                    <th className="py-1.5 px-2 text-right">財力/生産</th>
                    <th className="py-1.5 px-2 text-right">領土</th>
                    <th className="py-1.5 pl-2 text-right">統合指揮コマンド</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {dashboard.nations.map((n) => {
                    const meta = STATUS_META[n.status];
                    const power = n.army + n.navy * 2 + n.air * 2;
                    const totalWidthPct = Math.min(100, Math.round((power / maxForceTotal) * 100));
                    const armyShare = Math.round((n.army / Math.max(1, power)) * totalWidthPct);
                    const navyShare = Math.round(((n.navy * 2) / Math.max(1, power)) * totalWidthPct);
                    const airShare = Math.max(0, totalWidthPct - armyShare - navyShare);

                    const canCommand =
                      n.status === 'player_controlled' ||
                      n.status === 'allied' ||
                      n.status === 'surrendered';

                    return (
                      <tr
                        key={n.id}
                        onClick={() => setSelectedId(n.id)}
                        className={`cursor-pointer hover:bg-slate-900/80 ${
                          n.id === selectedNation.id ? 'bg-slate-900/90' : ''
                        }`}
                      >
                        <td className="py-2 pr-2">
                          <div className="font-bold text-white flex items-center gap-1.5 whitespace-nowrap">
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: n.color }}
                            />
                            {n.jpName.split('（')[0]}
                            {n.isRespawnCapital && (
                              <span className="px-1 py-0.2 rounded bg-amber-500/20 border border-amber-400/50 text-[9px] text-amber-300">
                                復活地
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] text-slate-400 font-mono-num whitespace-nowrap">
                            {n.capitalName} · {n.leaderDistMeters}m
                          </div>
                        </td>

                        <td className="py-2 px-2 whitespace-nowrap">
                          <span
                            className={`px-1.5 py-0.5 rounded border text-[10px] font-bold ${meta.badgeClass}`}
                          >
                            {meta.label}
                          </span>
                        </td>

                        <td className="py-2 px-2 min-w-[165px]">
                          <div className="flex items-center justify-between text-[10px] font-mono-num text-slate-300 mb-1">
                            <span>
                              陸{n.army} / 海{n.navy} / 空{n.air}
                            </span>
                            <span className="text-slate-400">計{n.army + n.navy + n.air}</span>
                          </div>
                          <div className="h-2 w-full bg-slate-900 rounded-full overflow-hidden flex">
                            <div
                              className="h-full bg-emerald-500"
                              style={{ width: `${armyShare}%` }}
                            />
                            <div
                              className="h-full bg-sky-400"
                              style={{ width: `${navyShare}%` }}
                            />
                            <div
                              className="h-full bg-amber-400"
                              style={{ width: `${airShare}%` }}
                            />
                          </div>
                        </td>

                        <td className="py-2 px-2 text-right font-mono-num whitespace-nowrap">
                          <div className="text-emerald-300 font-bold">¥{n.treasury}</div>
                          <div className="text-[10px] text-amber-300">生産 +{n.production}/10s</div>
                        </td>

                        <td className="py-2 px-2 text-right font-mono-num whitespace-nowrap">
                          <div className="text-white font-bold">{n.territoryPct}%</div>
                          <div className="text-[10px] text-slate-400">{n.territorySqKm}km²</div>
                        </td>

                        <td
                          className="py-2 pl-2 text-right whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center gap-1">
                            {!canCommand && (
                              <button
                                type="button"
                                onClick={() => onDeclareWar(n.id)}
                                className="px-2 py-1 rounded bg-rose-600 hover:bg-rose-500 text-white text-[10px] font-bold cursor-pointer"
                              >
                                開戦
                              </button>
                            )}
                            {n.status === 'surrendered' && (
                              <button
                                type="button"
                                onClick={() => onRecruitAlly(n.id)}
                                className="px-2 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-bold cursor-pointer"
                              >
                                仲間に
                              </button>
                            )}
                            {(n.status === 'player_controlled' || n.status === 'allied') && (
                              <>
                                <button
                                  type="button"
                                  title={`陸軍増強 (¥${BRANCH_DEPLOY_COST.army.treasuryCost})`}
                                  onClick={() => onDeployBranch(n.id, 'army')}
                                  className="px-1.5 py-1 rounded bg-emerald-700 hover:bg-emerald-600 text-white text-[10px] font-bold cursor-pointer flex items-center gap-0.5"
                                >
                                  <Crosshair className="w-2.5 h-2.5" />
                                  陸
                                </button>
                                <button
                                  type="button"
                                  title={`海軍増強 (¥${BRANCH_DEPLOY_COST.navy.treasuryCost})`}
                                  onClick={() => onDeployBranch(n.id, 'navy')}
                                  className="px-1.5 py-1 rounded bg-sky-700 hover:bg-sky-600 text-white text-[10px] font-bold cursor-pointer flex items-center gap-0.5"
                                >
                                  <Anchor className="w-2.5 h-2.5" />
                                  海
                                </button>
                                <button
                                  type="button"
                                  title={`空軍増強 (¥${BRANCH_DEPLOY_COST.air.treasuryCost})`}
                                  onClick={() => onDeployBranch(n.id, 'air')}
                                  className="px-1.5 py-1 rounded bg-amber-600 hover:bg-amber-500 text-white text-[10px] font-bold cursor-pointer flex items-center gap-0.5"
                                >
                                  <Plane className="w-2.5 h-2.5" />
                                  空
                                </button>
                              </>
                            )}
                            {(n.conquered || n.id === 'tsukuba') && (
                              <button
                                type="button"
                                onClick={() => onSetRespawnNation(n.id)}
                                className={`px-1.5 py-1 rounded text-[10px] font-bold border cursor-pointer ${
                                  n.isRespawnCapital
                                    ? 'bg-amber-500 border-amber-200 text-slate-950'
                                    : 'bg-slate-800 hover:bg-slate-700 border-slate-600 text-amber-300'
                                }`}
                              >
                                首都
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
