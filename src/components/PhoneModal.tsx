import React, { useEffect, useState } from 'react';
import { Flag, Heart, MessageSquare, Package, Shield, X } from 'lucide-react';
import { BRANCH_DEPLOY_COST } from '../game/nationWarSystem';
import { MISSIONS, WEAPONS } from '../game/rules';
import { ForceCommandOrder, GameHudSnapshot, WeaponId } from '../game/types';

interface PhoneModalProps {
  hud: GameHudSnapshot;
  initialTab?: 'sns' | 'missions' | 'duo' | 'trunk' | 'nation';
  onClose: () => void;
  onTransferTrunk: (weaponId: WeaponId) => void;
  onToggleAutoWar: () => void;
  onToggleWar: () => void;
  onDeployForce: (branch: 'army' | 'navy' | 'air') => void;
  onSetForceOrder: (order: ForceCommandOrder) => void;
  onDeployToMission: () => void;
}

export const PhoneModal: React.FC<PhoneModalProps> = ({
  hud,
  initialTab = 'sns',
  onClose,
  onTransferTrunk,
  onToggleAutoWar,
  onToggleWar,
  onDeployForce,
  onSetForceOrder,
  onDeployToMission,
}) => {
  const isStoryMode = hud.gameMode === 'story';
  const [tab, setTab] = useState<'sns' | 'missions' | 'duo' | 'trunk' | 'nation'>(
    isStoryMode && initialTab === 'nation' ? 'missions' : initialTab,
  );
  useEffect(() => {
    setTab(isStoryMode && initialTab === 'nation' ? 'missions' : initialTab);
  }, [initialTab, isStoryMode]);
  const active = hud.protagonists[hud.activeId];
  const { dashboard } = hud.warState;
  const shortCityName = (n: { id: string; jpName: string } | undefined) => {
    if (!n) return '敵国';
    if (n.id === 'arcadia') return 'アルカディア';
    return n.jpName.split('（')[0].replace(/市$/, '');
  };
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
  const enemyTotalForce =
    dashboard.enemyCoalitionForce.army +
    dashboard.enemyCoalitionForce.navy +
    dashboard.enemyCoalitionForce.air;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-slate-950/75">
      <div
        role="dialog"
        aria-label="つくばスマホ端末"
        className="w-full max-w-md bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh]"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 bg-slate-950 border-b border-slate-800">
          <div>
            <h2 className="font-display font-bold text-base text-white">TsukuOS スマートフォン</h2>
            <p className="text-xs text-slate-400 font-mono-num">
              共有口座: ¥{hud.sharedCash.toLocaleString()} · 関係性: {hud.relationshipStage}
            </p>
          </div>
          <button
            type="button"
            aria-label="スマホを閉じる"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className={`grid ${isStoryMode ? 'grid-cols-4' : 'grid-cols-5'} gap-1 p-1.5 bg-slate-950/60 border-b border-slate-800`}>
          <button
            type="button"
            onClick={() => setTab('sns')}
            className={`flex items-center justify-center gap-1 py-2 text-[11px] font-semibold rounded-md cursor-pointer ${
              tab === 'sns' ? 'bg-sky-600 text-white' : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            SNS
          </button>
          <button
            type="button"
            onClick={() => setTab('missions')}
            className={`flex items-center justify-center gap-1 py-2 text-[11px] font-semibold rounded-md cursor-pointer ${
              tab === 'missions' ? 'bg-sky-600 text-white' : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            <Shield className="w-3.5 h-3.5" />
            作戦
          </button>
          {!isStoryMode && (
            <button
              type="button"
              onClick={() => setTab('nation')}
              className={`flex items-center justify-center gap-1 py-2 text-[11px] font-semibold rounded-md cursor-pointer ${
                tab === 'nation' ? 'bg-amber-600 text-white' : 'text-amber-300 hover:bg-slate-800'
              }`}
            >
              <Flag className="w-3.5 h-3.5" />
              国家
            </button>
          )}
          <button
            type="button"
            onClick={() => setTab('duo')}
            className={`flex items-center justify-center gap-1 py-2 text-[11px] font-semibold rounded-md cursor-pointer ${
              tab === 'duo' ? 'bg-sky-600 text-white' : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            <Heart className="w-3.5 h-3.5" />
            2人
          </button>
          <button
            type="button"
            onClick={() => setTab('trunk')}
            className={`flex items-center justify-center gap-1 py-2 text-[11px] font-semibold rounded-md cursor-pointer ${
              tab === 'trunk' ? 'bg-sky-600 text-white' : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            <Package className="w-3.5 h-3.5" />
            トランク
          </button>
        </div>

        {/* Body */}
        <div className="p-4 overflow-y-auto space-y-3 flex-1">
          {tab === 'sns' && (
            <div className="space-y-3">
              {hud.snsPosts.map((post) => (
                <div key={post.id} className="p-3 rounded-lg bg-slate-800/70 border border-slate-700/70">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span className="font-bold text-slate-100">{post.author}</span>
                    <span>
                      {post.handle} · {post.timeAgo}
                    </span>
                  </div>
                  <p className="text-sm text-slate-200 mt-1.5 leading-snug">{post.content}</p>
                  <div className="flex items-center justify-between text-xs text-sky-400 mt-2">
                    <span>{post.tag}</span>
                    <span className="font-mono-num">♥ {post.likes}</span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === 'nation' && !isStoryMode && (
            <div className="space-y-3">
              {/* Auto-War Trigger Setting */}
              <div className="p-3 rounded-lg bg-slate-800/80 border border-slate-700 flex items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-bold text-white">越境攻撃で自動開戦</div>
                  <div className="text-[11px] text-slate-400">
                    つくば警察・自衛隊車両で新帝国を攻撃すると開戦
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onToggleAutoWar}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold shrink-0 cursor-pointer border ${
                    hud.warState.autoWarEnabled
                      ? 'bg-emerald-600 border-emerald-300 text-white'
                      : 'bg-slate-700 border-slate-500 text-slate-300'
                  }`}
                >
                  {hud.warState.autoWarEnabled ? 'ON' : 'OFF'}
                </button>
              </div>

              {/* Dual Nation Takeover Courses */}
              <div className="grid grid-cols-1 gap-2">
                {/* Course 1: JSDF Hyakuri Base Takeover vs Dictatorship */}
                <div className="p-3 rounded-lg bg-slate-800/80 border border-sky-500/50 space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-sky-300">
                      コース1: 百里基地 自衛隊乗っ取り（対 独裁国家）
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded font-bold text-[10px] shrink-0 ${
                        hud.warState.controlledSide === 'tsukuba'
                          ? 'bg-sky-900 text-sky-200'
                          : hud.warState.jsdfCommanderAlive
                            ? 'bg-slate-900 text-slate-300'
                            : 'bg-emerald-900 text-emerald-200'
                      }`}
                    >
                      {hud.warState.controlledSide === 'tsukuba'
                        ? '自衛隊 統帥権掌握済み'
                        : hud.warState.jsdfCommanderAlive
                          ? `司令官 ${hud.warState.jsdfCommanderDistMeters}m`
                          : '司令官 撃破済み'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-300 leading-relaxed">
                    百里基地 指令本部（X:382, Z:-316）にいる「自衛隊 司令官」を討伐すると自衛隊の陸・海・空軍（空母いずも改・戦艦・戦闘車両）を掌握し、独裁国家と戦争できます。
                  </p>
                </div>

                {/* Course 2: Dictatorship Takeover vs Tsukuba */}
                <div className="p-3 rounded-lg bg-slate-800/80 border border-amber-600/50 space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-amber-300">
                      コース2: 独裁国家アルカディア乗っ取り（対 つくば）
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded font-bold text-[10px] shrink-0 ${
                        hud.warState.controlledSide === 'dictatorship'
                          ? 'bg-emerald-900 text-emerald-200'
                          : hud.warState.dictatorAlive
                            ? 'bg-rose-900 text-rose-200'
                            : 'bg-emerald-900 text-emerald-200'
                      }`}
                    >
                      {hud.warState.controlledSide === 'dictatorship'
                        ? '新帝国 統治中'
                        : hud.warState.dictatorAlive
                          ? `総統 ${hud.warState.dictatorDistMeters}m`
                          : '総統 討伐済み'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-300 leading-relaxed">
                    海の1,000m東にある黄金宮殿（X:3750, Z:0）の中に入り、「総統ブラッド」を討伐すると新帝国を掌握し、帝国 陸・海・空軍を率いてつくば国家と戦争できます。
                  </p>
                </div>
              </div>

              {/* Active Nation Military Command & War Control */}
              <div
                className={`p-3 rounded-lg bg-slate-800/80 border space-y-2 ${
                  hud.warState.controlledSide === 'tsukuba'
                    ? 'border-sky-500/60'
                    : 'border-amber-600/50'
                }`}
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-white">陸・海・空軍 指揮コマンド</span>
                  <span
                    className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                      hud.warState.playerOwnsNation
                        ? 'bg-emerald-900 text-emerald-200'
                        : 'bg-slate-900 text-slate-400'
                    }`}
                  >
                    {hud.warState.playerOwnsNation
                      ? `指揮中: ${shortCityName(homeNation)} (目標: ${shortCityName(attackTargetNation)})`
                      : '未掌握（司令官 または 総統を討伐）'}
                  </span>
                </div>

                {hud.warState.playerOwnsNation && (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between text-[11px] font-mono-num bg-slate-900 px-2.5 py-1.5 rounded border border-slate-700">
                      <span className="text-emerald-300">
                        連合財力: ¥{dashboard.playerCoalitionTreasury.toLocaleString()}
                      </span>
                      <span className="text-amber-300">
                        生産力: {dashboard.playerCoalitionProduction}
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-1.5 text-center font-mono-num text-[11px]">
                      <div className="bg-slate-900 p-1.5 rounded border border-slate-700">
                        <div className="text-slate-400">陸軍</div>
                        <div className="text-white font-bold">{hud.warState.playerArmyCount}</div>
                      </div>
                      <div className="bg-slate-900 p-1.5 rounded border border-slate-700">
                        <div className="text-slate-400">海軍</div>
                        <div className="text-sky-300 font-bold">{hud.warState.playerNavyCount}</div>
                      </div>
                      <div className="bg-slate-900 p-1.5 rounded border border-slate-700">
                        <div className="text-slate-400">空軍</div>
                        <div className="text-amber-300 font-bold">{hud.warState.playerAirCount}</div>
                      </div>
                    </div>

                    <div>
                      <div className="text-[10px] font-bold text-slate-400 mb-1">
                        全軍 一括作戦命令（軍種別は戦況ダッシュボードで個別設定可）
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {(
                          [
                            ['attack_tsukuba', attackLabel],
                            ['escort_player', 'プレイヤー護衛'],
                            ['defend_empire', defendLabel],
                          ] as const
                        ).map(([ord, label]) => (
                          <button
                            key={ord}
                            type="button"
                            onClick={() => onSetForceOrder(ord)}
                            className={`py-1.5 px-1 rounded-lg text-[11px] font-bold cursor-pointer border ${
                              hud.warState.commandOrder === ord
                                ? 'bg-amber-500 border-amber-200 text-slate-950'
                                : 'bg-slate-900 border-slate-600 text-slate-300 hover:bg-slate-800'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-1.5">
                      <button
                        type="button"
                        onClick={() => onDeployForce('army')}
                        className="py-2 px-1 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white text-[11px] font-bold cursor-pointer"
                      >
                        陸軍増強 (¥{BRANCH_DEPLOY_COST.army.treasuryCost})
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeployForce('navy')}
                        className="py-2 px-1 rounded-lg bg-sky-700 hover:bg-sky-600 text-white text-[11px] font-bold cursor-pointer"
                      >
                        海軍増強 (¥{BRANCH_DEPLOY_COST.navy.treasuryCost})
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeployForce('air')}
                        className="py-2 px-1 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-[11px] font-bold cursor-pointer"
                      >
                        空軍増強 (¥{BRANCH_DEPLOY_COST.air.treasuryCost})
                      </button>
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  onClick={onToggleWar}
                  className={`w-full py-2 rounded-lg text-xs font-bold cursor-pointer border ${
                    hud.warState.warActive
                      ? 'bg-rose-700 hover:bg-rose-600 border-rose-400 text-white'
                      : hud.warState.controlledSide === 'tsukuba'
                        ? 'bg-sky-600 hover:bg-sky-500 border-sky-300 text-white'
                        : 'bg-amber-600 hover:bg-amber-500 border-amber-300 text-white'
                  }`}
                >
                  {hud.warState.warActive
                    ? `停戦を宣言する（戦闘中 · 敵対戦力 ${enemyTotalForce}）`
                    : `${shortCityName(attackTargetNation)}へ宣戦布告（全面戦争開始）`}
                </button>
              </div>
            </div>
          )}

          {tab === 'missions' && (
            <div className="space-y-3">
              <div className="p-3 rounded-lg bg-slate-950/90 border border-rose-500/60 flex items-center justify-between gap-2">
                <div>
                  <div className="text-[10px] font-bold tracking-wider text-rose-400">
                    CAMPAIGN · OPERATION: ECLIPSE SOVEREIGN
                  </div>
                  <div className="text-xs font-bold text-white mt-0.5">
                    世界12カ国 縦断ストーリー作戦 ({hud.completedMissionCount}/{MISSIONS.length} 完了)
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onDeployToMission();
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 border border-rose-300 text-[11px] font-bold text-white cursor-pointer shrink-0"
                >
                  現在作戦へ降下
                </button>
              </div>

              {([1, 2, 3, 4] as const).map((actNum) => {
                const actMissions = MISSIONS.filter((m) => m.actNumber === actNum);
                const actTitle = actMissions[0]?.actTitle ?? '';
                return (
                  <div key={actNum} className="space-y-2">
                    <div className="px-2 py-1 rounded bg-slate-800/90 border border-slate-700 text-[11px] font-bold text-sky-300">
                      ACT {actNum} — {actTitle}
                    </div>
                    {actMissions.map((m) => {
                      const isDone = m.stepNumber <= hud.completedMissionCount;
                      const isCur = !isDone && m.id === hud.currentMission.id;
                      return (
                        <div
                          key={m.id}
                          className={`p-3 rounded-lg border space-y-1.5 ${
                            isCur
                              ? 'bg-rose-950/55 border-rose-500/80'
                              : isDone
                                ? 'bg-emerald-950/30 border-emerald-700/50'
                                : 'bg-slate-800/45 border-slate-700/50 opacity-80'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 text-[10px] font-mono-num">
                                <span
                                  className={`px-1.5 py-0.5 rounded font-bold ${
                                    isCur
                                      ? 'bg-rose-600 text-white'
                                      : isDone
                                        ? 'bg-emerald-700 text-emerald-100'
                                        : 'bg-slate-700 text-slate-300'
                                  }`}
                                >
                                  {isCur ? '作戦中' : isDone ? '完了' : '待機'}
                                </span>
                                <span className="text-sky-300 font-bold">{m.operationCode}</span>
                                <span className="text-slate-400 truncate">· {m.targetLabel}</span>
                              </div>
                              <div className="font-bold text-white mt-0.5">{m.title}</div>
                            </div>
                            <span className="font-mono-num text-amber-400 font-bold shrink-0">
                              +¥{m.rewardCash.toLocaleString()}
                            </span>
                          </div>

                          <p className="text-[11px] text-slate-200 leading-relaxed">{m.instruction}</p>

                          <div className="p-2 rounded bg-slate-950/75 border border-slate-800 text-[11px] space-y-0.5">
                            <div className="text-amber-300 font-semibold">{m.briefingSpeaker}</div>
                            <div className="text-slate-300">{m.briefingLine}</div>
                            {isDone && (
                              <div className="text-emerald-300 pt-0.5">報告: {m.debriefLine}</div>
                            )}
                          </div>

                          {isCur && (
                            <button
                              type="button"
                              onClick={() => {
                                onClose();
                                onDeployToMission();
                              }}
                              className="w-full py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 border border-rose-300 text-xs font-bold text-white cursor-pointer"
                            >
                              作戦空域へ強襲降下（ファスト展開: X:{m.targetX}, Z:{m.targetZ}）
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'duo' && (
            <div className="space-y-3">
              <div className="p-3 rounded-lg bg-slate-800/80 border border-slate-700">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-400">2人の関係性 (4段階)</span>
                  <span className="text-sm font-bold text-rose-400">{hud.relationshipStage}</span>
                </div>
                <div className="w-full h-2.5 bg-slate-950 rounded-full mt-2 overflow-hidden">
                  <div
                    className="h-full bg-rose-500"
                    style={{ width: `${Math.round(hud.relationshipScore)}%` }}
                  />
                </div>
              </div>

              <div className="p-3 rounded-lg bg-slate-800/80 border border-slate-700 space-y-1.5">
                <div className="text-sm font-bold text-sky-400">{active.name}</div>
                <div className="text-xs text-slate-300 leading-relaxed">{active.backstory}</div>
                <div className="text-xs text-amber-300 pt-1">
                  変身能力: {active.transformName} — {active.transformDesc}
                </div>
                <div className="grid grid-cols-3 gap-2 pt-2 text-xs font-mono-num">
                  <div className="bg-slate-900 p-2 rounded">
                    <div className="text-slate-400">筋力</div>
                    <div className="text-white font-bold">{active.lifestyle.strength}</div>
                  </div>
                  <div className="bg-slate-900 p-2 rounded">
                    <div className="text-slate-400">スタミナ</div>
                    <div className="text-white font-bold">{active.lifestyle.stamina}</div>
                  </div>
                  <div className="bg-slate-900 p-2 rounded">
                    <div className="text-slate-400">体型</div>
                    <div className="text-white font-bold">{active.lifestyle.physique}</div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === 'trunk' && (
            <div className="space-y-3">
              <p className="text-xs text-slate-300">
                大型武器（アサルトライフル・ランチャー等）は車のトランクと手持ちインベントリ間で出し入れできます。
              </p>
              <div>
                <h3 className="text-xs font-bold text-sky-400 mb-1.5">手持ち武器 ({hud.carriedWeapons.length}/5)</h3>
                <div className="space-y-1.5">
                  {hud.carriedWeapons.map((wid) => (
                    <div
                      key={wid}
                      className="flex items-center justify-between p-2.5 rounded-lg bg-slate-800 border border-slate-700"
                    >
                      <div>
                        <div className="text-xs font-bold text-white">{WEAPONS[wid].jpName}</div>
                        <div className="text-[11px] font-mono-num text-slate-400">
                          {wid === 'knife' ? '近接斬撃: ∞' : `弾薬: ${wid === 'pistol' ? '∞' : hud.ammo[wid]}`}
                        </div>
                      </div>
                      {wid !== 'pistol' && wid !== 'knife' && (
                        <button
                          type="button"
                          onClick={() => onTransferTrunk(wid)}
                          className="px-2.5 py-1 text-xs rounded bg-slate-700 hover:bg-slate-600 text-white cursor-pointer"
                        >
                          トランクへ保管
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <h3 className="text-xs font-bold text-amber-400 mb-1.5">車のトランク内 ({hud.trunkWeapons.length})</h3>
                <div className="space-y-1.5">
                  {hud.trunkWeapons.length === 0 ? (
                    <div className="text-xs text-slate-500">トランクは空です</div>
                  ) : (
                    hud.trunkWeapons.map((wid) => (
                      <div
                        key={wid}
                        className="flex items-center justify-between p-2.5 rounded-lg bg-slate-800/60 border border-slate-700"
                      >
                        <div className="text-xs font-bold text-slate-200">{WEAPONS[wid].jpName}</div>
                        <button
                          type="button"
                          onClick={() => onTransferTrunk(wid)}
                          className="px-2.5 py-1 text-xs rounded bg-amber-600 hover:bg-amber-500 text-white cursor-pointer"
                        >
                          取り出す
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
