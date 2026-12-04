import React, { useState } from 'react';
import {
  formatPlayTime,
  SAVE_SLOT_IDS,
  SAVE_SLOT_LABELS,
  SaveSlotId,
  SaveSlotMeta,
} from '../game/saveSystem';
import { GameHudSnapshot, NationId } from '../game/types';

interface PauseGameOverModalProps {
  hud: GameHudSnapshot;
  saveSlots: SaveSlotMeta[];
  onResume: () => void;
  onRestart: () => void;
  onTitle: () => void;
  onSelectRespawnNation: (id: NationId) => void;
  onRespawnAtCapital: () => void;
  onSaveSlot: (slotId: SaveSlotId) => boolean;
  onLoadSlot: (slotId: SaveSlotId) => boolean;
  onDeleteSlot: (slotId: SaveSlotId) => void;
}

export const PauseGameOverModal: React.FC<PauseGameOverModalProps> = ({
  hud,
  saveSlots,
  onResume,
  onRestart,
  onTitle,
  onSelectRespawnNation,
  onRespawnAtCapital,
  onSaveSlot,
  onLoadSlot,
  onDeleteSlot,
}) => {
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);
  const isGameOver = hud.screen === 'gameover';
  if (hud.screen !== 'paused' && !isGameOver) return null;

  const isStoryMode = hud.gameMode === 'story';
  const availableCapitals = hud.warState.dashboard.nations.filter(
    (n) => n.conquered || n.id === 'tsukuba',
  );
  const selectedCapital =
    (isStoryMode
      ? availableCapitals.find((n) => n.id === 'tsukuba')
      : availableCapitals.find((n) => n.id === hud.warState.dashboard.respawnNationId)) ??
    availableCapitals[0];

  const metaBySlot = new Map<SaveSlotId, SaveSlotMeta>(
    saveSlots.map((m) => [m.slotId, m]),
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80">
      <div
        role="dialog"
        aria-label={isGameOver ? '行動不能' : '一時停止'}
        className="w-full max-w-lg bg-slate-900 border border-slate-700 rounded-2xl p-5 shadow-2xl space-y-3.5 max-h-[92vh] overflow-y-auto"
      >
        <div>
          <div className="text-[11px] font-bold text-sky-400 mb-0.5">
            {isStoryMode ? 'ストーリー編（全17話）' : 'オープンワールド編'}
          </div>
          <h2 className="font-display font-extrabold text-2xl text-white">
            {isGameOver ? '行動不能 (WASTED)' : 'ゲーム一時停止'}
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            {isGameOver
              ? 'リスポーン地点またはセーブデータから再開できます。'
              : '進行状況のセーブ / ロード、再出撃、タイトル復帰ができます。'}
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2.5 text-center font-mono-num">
          <div className="bg-slate-950 border border-slate-800 rounded-lg p-2.5">
            <div className="text-[11px] text-slate-400">共有資金</div>
            <div className="text-sm font-bold text-emerald-400">
              ¥{hud.sharedCash.toLocaleString()}
            </div>
          </div>
          <div className="bg-slate-950 border border-slate-800 rounded-lg p-2.5">
            <div className="text-[11px] text-slate-400">撃破数</div>
            <div className="text-sm font-bold text-white">{hud.stats.kills}</div>
          </div>
          <div className="bg-slate-950 border border-slate-800 rounded-lg p-2.5">
            <div className="text-[11px] text-slate-400">強盗成功</div>
            <div className="text-sm font-bold text-amber-400">{hud.stats.heistsCompleted}</div>
          </div>
        </div>

        {/* Save / Load Section */}
        <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-sky-300">セーブ / ロード (自動保存＋3スロット)</span>
            {saveFeedback && (
              <span className="text-[11px] text-emerald-400 font-semibold">{saveFeedback}</span>
            )}
          </div>
          <div className="space-y-1.5">
            {SAVE_SLOT_IDS.map((slotId) => {
              const meta = metaBySlot.get(slotId);
              const isAuto = slotId === 'autosave';
              return (
                <div
                  key={slotId}
                  className="flex items-center justify-between gap-2 bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-2"
                >
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-white flex items-center gap-1.5">
                      <span>{SAVE_SLOT_LABELS[slotId]}</span>
                      {meta?.gameMode && (
                        <span className="text-[10px] text-sky-300 font-semibold">
                          [{meta.gameMode === 'story' ? 'ストーリー' : 'オープン'}]
                        </span>
                      )}
                      {meta && (
                        <span className="text-[10px] font-mono-num text-emerald-400">
                          ¥{meta.sharedCash.toLocaleString()}
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] text-slate-400 truncate">
                      {meta
                        ? `${meta.missionTitle} · ${meta.nationName.split('（')[0]} · ${formatPlayTime(meta.playTimeSeconds)}`
                        : '空きスロット'}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {!isGameOver && !isAuto && (
                      <button
                        type="button"
                        onClick={() => {
                          const ok = onSaveSlot(slotId);
                          setSaveFeedback(
                            ok
                              ? `${SAVE_SLOT_LABELS[slotId]} に保存しました`
                              : '保存に失敗しました',
                          );
                        }}
                        className="px-2.5 py-1 rounded bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-bold cursor-pointer"
                      >
                        セーブ
                      </button>
                    )}
                    {meta && (
                      <button
                        type="button"
                        onClick={() => {
                          const ok = onLoadSlot(slotId);
                          setSaveFeedback(
                            ok ? `${SAVE_SLOT_LABELS[slotId]} を読込` : '読込に失敗しました',
                          );
                        }}
                        className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold cursor-pointer"
                      >
                        読込
                      </button>
                    )}
                    {meta && !isAuto && (
                      <button
                        type="button"
                        aria-label={`${SAVE_SLOT_LABELS[slotId]}を削除`}
                        onClick={() => {
                          onDeleteSlot(slotId);
                          setSaveFeedback(`${SAVE_SLOT_LABELS[slotId]} を削除しました`);
                        }}
                        className="px-2 py-1 rounded bg-slate-800 hover:bg-rose-700 text-slate-300 hover:text-white text-[11px] font-semibold cursor-pointer"
                      >
                        削除
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Respawn Capital Selector (Open World Only) */}
        {!isStoryMode && (
          <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-amber-300">リスポーン首都の選択</span>
              <span className="text-[10px] font-mono-num text-slate-400">
                解放済み {availableCapitals.length}首都
              </span>
            </div>
            <div className="grid grid-cols-2 gap-1.5 max-h-28 overflow-y-auto">
              {availableCapitals.map((cap) => {
                const selected = cap.id === selectedCapital.id;
                return (
                  <button
                    key={cap.id}
                    type="button"
                    onClick={() => onSelectRespawnNation(cap.id)}
                    className={`px-2.5 py-1.5 rounded-lg text-left border cursor-pointer transition-colors ${
                      selected
                        ? 'bg-amber-500/20 border-amber-400 text-white'
                        : 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    <div className="text-[11px] font-bold truncate">{cap.capitalName}</div>
                    <div className="text-[10px] text-slate-400 truncate">
                      {cap.jpName.split('（')[0]}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="flex flex-col gap-2">
          {!isGameOver && (
            <button
              type="button"
              onClick={onResume}
              className="w-full py-3 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-display font-bold text-sm cursor-pointer"
            >
              ゲームに戻る (Resume)
            </button>
          )}
          <button
            type="button"
            data-start={isGameOver ? 'true' : undefined}
            onClick={onRespawnAtCapital}
            className="w-full py-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-display font-bold text-sm cursor-pointer"
          >
            {selectedCapital.capitalName} でリスポーン
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="w-full py-2.5 rounded-lg bg-rose-700 hover:bg-rose-600 text-white font-display font-bold text-xs cursor-pointer"
          >
            最初からやり直す（全リセット）
          </button>
          <button
            type="button"
            onClick={onTitle}
            className="w-full py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs cursor-pointer"
          >
            タイトル画面へ戻る
          </button>
        </div>
      </div>
    </div>
  );
};
