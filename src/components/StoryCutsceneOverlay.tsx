import React from 'react';
import { Award, ChevronRight, FastForward, RotateCcw } from 'lucide-react';
import { STORY_CAST } from '../game/storyData';
import { CutsceneSnapshot } from '../game/types';

interface StoryCutsceneOverlayProps {
  cutscene: CutsceneSnapshot;
  onAdvance: () => void;
  onSkip: () => void;
}

const EMOTION_LABELS: Record<string, string> = {
  calm: '沈着',
  tense: '緊迫',
  suspicious: '疑惑',
  urgent: '緊急',
  determined: '決意',
  shocked: '驚愕',
  betrayed: '裏切り',
};

export const StoryCutsceneOverlay: React.FC<StoryCutsceneOverlayProps> = ({
  cutscene,
  onAdvance,
  onSkip,
}) => {
  if (!cutscene.active) return null;
  const line = cutscene.lines[cutscene.lineIndex] ?? cutscene.lines[0];
  if (!line) return null;

  const speaker = STORY_CAST[line.speakerId];
  const listener = STORY_CAST[line.listenerId];
  const isLastLine = cutscene.lineIndex + 1 >= cutscene.lines.length;

  return (
    <div
      data-testid="story-cutscene-overlay"
      className="fixed inset-0 z-30 flex flex-col justify-between pointer-events-none select-none"
      style={{
        background:
          'linear-gradient(180deg, rgba(2,6,23,0.72) 0%, rgba(2,6,23,0) 18%, rgba(2,6,23,0) 64%, rgba(2,6,23,0.88) 100%)',
      }}
    >
      {/* Top Cinema Letterbox Header */}
      <div className="px-4 py-3 sm:px-8 sm:py-4 flex items-center justify-between gap-3 pointer-events-auto">
        <div className="min-w-0">
          <div className="text-[11px] font-mono-num tracking-wider text-amber-400 font-bold">
            {cutscene.actTitle} · {cutscene.operationCode} ·{' '}
            {cutscene.phase === 'intro' ? '作戦開始ブリーフィング' : '作戦完了報告'}
          </div>
          <h2 className="font-display font-extrabold text-sm sm:text-lg text-white truncate">
            {cutscene.missionTitle}
          </h2>
        </div>

        <button
          type="button"
          data-cutscene-skip="true"
          onClick={onSkip}
          className="px-3 py-1.5 rounded-md bg-slate-900/90 hover:bg-slate-800 border border-slate-600 text-xs font-semibold text-slate-200 flex items-center gap-1.5 cursor-pointer shrink-0"
        >
          <FastForward className="w-3.5 h-3.5 text-amber-400" />
          スキップ
        </button>
      </div>

      {/* Bottom Cinema Subtitle + Dialogue Box */}
      <div className="px-3 pb-4 sm:px-8 sm:pb-6 flex justify-center pointer-events-auto">
        <div className="w-full max-w-3xl bg-slate-950/92 border border-slate-700 rounded-xl p-4 sm:p-5 shadow-2xl space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <span
                className="w-1.5 h-6 rounded-sm shrink-0"
                style={{ backgroundColor: speaker.accentColor }}
              />
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span
                    className="font-display font-extrabold text-sm sm:text-base"
                    style={{ color: speaker.accentColor }}
                  >
                    {speaker.name}
                  </span>
                  <span className="text-[11px] font-mono-num text-slate-400">
                    {speaker.codename}
                  </span>
                  <span className="text-[11px] font-semibold text-slate-300 bg-slate-800 px-1.5 py-0.5 rounded">
                    {speaker.relationLabel}
                  </span>
                  <span className="text-[10px] font-semibold text-amber-300 bg-slate-900 border border-amber-500/40 px-1.5 py-0.5 rounded">
                    {EMOTION_LABELS[line.emotion] ?? '会話'}
                  </span>
                  <span
                    data-testid="cutscene-presence-badge"
                    data-presence={line.presence}
                    className={`text-[10px] font-mono-num font-bold px-1.5 py-0.5 rounded border ${
                      line.presence === 'radio'
                        ? 'bg-emerald-950 border-emerald-500/70 text-emerald-300'
                        : 'bg-sky-950 border-sky-500/70 text-sky-300'
                    }`}
                  >
                    {line.presence === 'radio' ? '暗号無線通話 // RADIO' : '現地対面 // ON-SCENE'}
                  </span>
                </div>
                <div className="text-[10px] text-slate-400 mt-0.5">
                  相手: {listener.name} ({listener.relationLabel})
                </div>
              </div>
            </div>

            <div className="text-xs font-mono-num text-slate-400 shrink-0">
              {cutscene.lineIndex + 1} / {cutscene.lines.length}
            </div>
          </div>

          <p
            data-testid="cutscene-subtitle-text"
            className="text-sm sm:text-base text-slate-100 leading-relaxed min-h-[3.2rem]"
          >
            {line.text}
          </p>

          <div className="flex items-center justify-between gap-3 pt-1">
            <span className="text-[11px] text-slate-400">
              Enter / Space / クリックで次のセリフへ
            </span>
            <button
              type="button"
              data-cutscene-next="true"
              onClick={onAdvance}
              className="px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 active:scale-[0.98] text-white font-display font-bold text-xs sm:text-sm flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <span>{isLastLine ? (cutscene.phase === 'intro' ? '作戦開始' : '次へ進む') : '次へ'}</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

interface StoryFinaleModalProps {
  visible: boolean;
  sharedCash: number;
  kills: number;
  onContinueExplore: () => void;
  onSwitchOpenWorld: () => void;
  onReturnTitle: () => void;
}

export const StoryFinaleModal: React.FC<StoryFinaleModalProps> = ({
  visible,
  sharedCash,
  kills,
  onContinueExplore,
  onSwitchOpenWorld,
  onReturnTitle,
}) => {
  if (!visible) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85">
      <div
        role="dialog"
        aria-label="ストーリー完結"
        className="w-full max-w-lg bg-slate-900 border border-amber-500/60 rounded-2xl p-6 shadow-2xl space-y-4"
      >
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-amber-500/15 border border-amber-400/50 flex items-center justify-center shrink-0">
            <Award className="w-6 h-6 text-amber-400" />
          </div>
          <div>
            <div className="text-xs font-bold text-amber-400 tracking-wider">
              OPERATION: ECLIPSE SOVEREIGN 完結
            </div>
            <h2 className="font-display font-extrabold text-xl sm:text-2xl text-white">
              ストーリー編 全17話クリア！
            </h2>
          </div>
        </div>

        <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
          裏切りの黒幕・九条誠二の陰謀と総統ブラッドの独裁体制を完全に打ち砕き、関 航太郎・黒澤 ユリ・桐生 蓮・望月 隼人はつくばと世界12カ国の平和を取り戻した。
        </p>

        <div className="grid grid-cols-2 gap-3 font-mono-num">
          <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
            <div className="text-[11px] text-slate-400">最終共有資金</div>
            <div className="text-base font-bold text-emerald-400">
              ¥{sharedCash.toLocaleString()}
            </div>
          </div>
          <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
            <div className="text-[11px] text-slate-400">作戦撃破数</div>
            <div className="text-base font-bold text-white">{kills}</div>
          </div>
        </div>

        <div className="flex flex-col gap-2 pt-1">
          <button
            type="button"
            onClick={onSwitchOpenWorld}
            className="w-full py-3 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-display font-bold text-sm cursor-pointer"
          >
            オープンワールド編で戦争・外交・自由犯罪を遊ぶ
          </button>
          <button
            type="button"
            onClick={onContinueExplore}
            className="w-full py-2.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-display font-bold text-xs cursor-pointer"
          >
            このままストーリー世界で自由探索を続ける
          </button>
          <button
            type="button"
            onClick={onReturnTitle}
            className="w-full py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            タイトル画面へ戻る
          </button>
        </div>
      </div>
    </div>
  );
};
