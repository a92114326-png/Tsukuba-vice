import React, { useState } from 'react';
import { BookOpen, Globe2 } from 'lucide-react';
import { INITIAL_PROTAGONISTS } from '../game/rules';
import { formatPlayTime, SaveSlotMeta } from '../game/saveSystem';
import { GameMode } from '../game/types';

interface TitleScreenProps {
  onStart: (mode: GameMode) => void;
  onContinue: () => void;
  latestSave: SaveSlotMeta | null;
  i3sBuildingsCount: number;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  onStart,
  onContinue,
  latestSave,
  i3sBuildingsCount,
}) => {
  const [selectedMode, setSelectedMode] = useState<GameMode>('story');
  const kotaro = INITIAL_PROTAGONISTS.kotaro;
  const yuri = INITIAL_PROTAGONISTS.yuri;

  return (
    <div className="fixed inset-0 z-30 flex flex-col justify-between p-5 md:p-10 bg-gradient-to-r from-slate-950/90 via-slate-950/55 to-slate-950/15 overflow-y-auto">
      {/* Top Region: Title Emblem & Mode Selector */}
      <div className="max-w-3xl space-y-4">
        <svg
          viewBox="0 0 460 92"
          className="w-full max-w-md h-auto drop-shadow-lg"
          aria-label="TSUKUBA VICE"
        >
          <rect x="2" y="10" width="8" height="72" fill="#f43f5e" />
          <text
            x="22"
            y="54"
            fill="#f8fafc"
            fontFamily="Outfit, sans-serif"
            fontWeight="900"
            fontSize="44"
            letterSpacing="2"
          >
            TSUKUBA VICE
          </text>
          <text
            x="24"
            y="80"
            fill="#38bdf8"
            fontFamily="Plus Jakarta Sans, sans-serif"
            fontWeight="700"
            fontSize="14"
            letterSpacing="3"
          >
            つくば市 3D都市スパイ・サスペンス＆オープンワールド
          </text>
        </svg>

        <p className="text-xs sm:text-sm text-slate-200 max-w-2xl leading-relaxed">
          茨城県つくば駅周辺の実在3D都市データ（ArcGIS I3S）と世界12カ国を舞台に、上司・同僚・後輩と共に裏切りの真相へ迫る「ストーリー編（全17話）」と、全面戦争・犯罪・国家制圧を自由に楽しめる「オープンワールド編」を選択して出撃できます。
        </p>

        {/* Mode Selection: Story Mode vs Open World Mode */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <button
            type="button"
            data-mode="story"
            aria-pressed={selectedMode === 'story'}
            onClick={() => setSelectedMode('story')}
            className={`text-left rounded-xl p-3.5 border transition-all cursor-pointer ${
              selectedMode === 'story'
                ? 'bg-sky-950/90 border-sky-400 shadow-lg ring-1 ring-sky-400/50'
                : 'bg-slate-900/85 border-slate-700 hover:border-slate-500'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-sky-400 shrink-0" />
                <span className="font-display font-extrabold text-sm sm:text-base text-white">
                  ストーリー編
                </span>
              </div>
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                  selectedMode === 'story'
                    ? 'bg-sky-500 text-slate-950'
                    : 'bg-slate-800 text-slate-300'
                }`}
              >
                {selectedMode === 'story' ? '選択中' : '全17話'}
              </span>
            </div>
            <p className="text-[11px] text-slate-300 mt-1.5 leading-relaxed">
              上司・同僚・後輩との第三人称アニメーション会話＆字幕つきサスペンス作戦。戦争・手配追撃・基地警報・相棒の誤射を無効化し物語に集中できます。
            </p>
          </button>

          <button
            type="button"
            data-mode="open_world"
            aria-pressed={selectedMode === 'open_world'}
            onClick={() => setSelectedMode('open_world')}
            className={`text-left rounded-xl p-3.5 border transition-all cursor-pointer ${
              selectedMode === 'open_world'
                ? 'bg-rose-950/90 border-rose-400 shadow-lg ring-1 ring-rose-400/50'
                : 'bg-slate-900/85 border-slate-700 hover:border-slate-500'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Globe2 className="w-4 h-4 text-rose-400 shrink-0" />
                <span className="font-display font-extrabold text-sm sm:text-base text-white">
                  オープンワールド編
                </span>
              </div>
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                  selectedMode === 'open_world'
                    ? 'bg-rose-500 text-white'
                    : 'bg-slate-800 text-slate-300'
                }`}
              >
                {selectedMode === 'open_world' ? '選択中' : '自由行動'}
              </span>
            </div>
            <p className="text-[11px] text-slate-300 mt-1.5 leading-relaxed">
              12カ国の外交・全面戦争・陸海空軍の配備・手配度★6の警察逃走・民間機での各国周遊を好きな順で遊べます（カットシーンなし）。
            </p>
          </button>
        </div>

        {/* Dual Protagonist Preview */}
        <div className="hidden sm:grid grid-cols-2 gap-3">
          <div className="bg-slate-900/80 border border-sky-500/35 rounded-lg p-3">
            <div className="text-xs font-bold text-sky-400">
              {kotaro.name} · 変身: {kotaro.transformName}
            </div>
            <div className="text-[11px] text-slate-300 mt-1 line-clamp-2">{kotaro.backstory}</div>
          </div>
          <div className="bg-slate-900/80 border border-rose-500/35 rounded-lg p-3">
            <div className="text-xs font-bold text-rose-400">
              {yuri.name} · 変身: {yuri.transformName}
            </div>
            <div className="text-[11px] text-slate-300 mt-1 line-clamp-2">{yuri.backstory}</div>
          </div>
        </div>
      </div>

      {/* Bottom Bar: Start / Continue + Control Hint */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pt-4">
        <div className="flex flex-wrap items-center gap-3">
          {latestSave && (
            <button
              type="button"
              data-continue="true"
              onClick={onContinue}
              className="px-5 py-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 active:scale-[0.98] text-white text-left shadow-lg cursor-pointer transition-all shrink-0 border border-emerald-400/50"
            >
              <div className="font-display font-extrabold text-sm sm:text-base tracking-wide">
                続きから再開 ({latestSave.label} ·{' '}
                {latestSave.gameMode === 'story' ? 'ストーリー編' : 'オープンワールド編'})
              </div>
              <div className="text-[11px] text-emerald-100 font-mono-num">
                {latestSave.missionTitle} · ¥{latestSave.sharedCash.toLocaleString()} ·{' '}
                {formatPlayTime(latestSave.playTimeSeconds)}
              </div>
            </button>
          )}
          <button
            type="button"
            data-start="true"
            onClick={() => onStart(selectedMode)}
            className={`px-7 py-3.5 rounded-lg active:scale-[0.98] text-white font-display font-extrabold text-base sm:text-lg tracking-wide shadow-lg cursor-pointer transition-all whitespace-nowrap shrink-0 ${
              selectedMode === 'story'
                ? 'bg-sky-600 hover:bg-sky-500'
                : 'bg-rose-600 hover:bg-rose-500'
            }`}
          >
            {selectedMode === 'story'
              ? 'ストーリー編を開始'
              : 'オープンワールド編を開始'}
          </button>
          <span className="text-xs font-mono-num text-slate-300">
            {i3sBuildingsCount > 0
              ? `実在3D建物 ${i3sBuildingsCount}棟 ロード完了`
              : 'つくば市3D都市データ読込中...'}
          </span>
        </div>

        <p className="text-xs text-slate-300 whitespace-nowrap">
          移動スティック / WASD · 画面スワイプで視点回転 · Space/連射ボタンで射撃 · T 変身 · Q キャラ切替
        </p>
      </div>
    </div>
  );
};
