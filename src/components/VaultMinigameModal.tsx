import React, { useMemo, useState } from 'react';
import { Lock, Unlock, X } from 'lucide-react';

interface VaultMinigameModalProps {
  onSuccess: (bonusCash: number) => void;
  onClose: () => void;
}

export const VaultMinigameModal: React.FC<VaultMinigameModalProps> = ({ onSuccess, onClose }) => {
  const targets = useMemo(() => [3, 7, 5], []);
  const [dials, setDials] = useState([0, 0, 0]);
  const [drillingProgress, setDrillingProgress] = useState(0);

  const allAligned = dials.every((val, i) => val === targets[i]);

  const adjustDial = (idx: number, delta: number) => {
    setDials((prev) => prev.map((v, i) => (i === idx ? (v + delta + 10) % 10 : v)));
  };

  const handleUnlock = () => {
    if (!allAligned) return;
    const bonus = 150000 + Math.floor(Math.random() * 250000);
    onSuccess(bonus);
  };

  const handleForceDrill = () => {
    const next = Math.min(100, drillingProgress + 34);
    setDrillingProgress(next);
    if (next >= 100) {
      onSuccess(120000);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80">
      <div
        role="dialog"
        aria-label="銀行金庫破り"
        className="w-full max-w-md bg-slate-900 border-2 border-amber-500/70 rounded-2xl p-5 shadow-2xl space-y-4"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-amber-400">
            {allAligned ? <Unlock className="w-5 h-5" /> : <Lock className="w-5 h-5" />}
            <h2 className="font-display font-bold text-lg text-white">つくば中央銀行 金庫破り</h2>
          </div>
          <button
            type="button"
            aria-label="閉じる"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-xs text-slate-300">
          ユリの量子暗号スキャナが目標コードを解析：ダイヤルを「{targets.join(' - ')}」に合わせるか、強行ドリルで破砕せよ！
        </p>

        {/* 3 Tumbler Dials */}
        <div className="grid grid-cols-3 gap-3 py-2">
          {dials.map((val, idx) => {
            const matched = val === targets[idx];
            return (
              <div
                key={idx}
                className={`flex flex-col items-center p-3 rounded-xl border ${
                  matched ? 'bg-emerald-950/60 border-emerald-500' : 'bg-slate-950 border-slate-700'
                }`}
              >
                <button
                  type="button"
                  onClick={() => adjustDial(idx, 1)}
                  className="w-full py-1 text-xs font-bold bg-slate-800 hover:bg-slate-700 text-white rounded cursor-pointer"
                >
                  ▲
                </button>
                <span className="text-3xl font-mono-num font-bold text-white my-2">{val}</span>
                <button
                  type="button"
                  onClick={() => adjustDial(idx, -1)}
                  className="w-full py-1 text-xs font-bold bg-slate-800 hover:bg-slate-700 text-white rounded cursor-pointer"
                >
                  ▼
                </button>
              </div>
            );
          })}
        </div>

        <div className="flex flex-col gap-2">
          <button
            type="button"
            disabled={!allAligned}
            onClick={handleUnlock}
            className={`w-full py-3 rounded-lg font-display font-bold text-sm transition-colors cursor-pointer ${
              allAligned
                ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                : 'bg-slate-800 text-slate-500 cursor-not-allowed'
            }`}
          >
            {allAligned ? '金庫を開放して現金強奪！' : 'ダイヤルを目標コードに合わせてください'}
          </button>

          <button
            type="button"
            onClick={handleForceDrill}
            className="w-full py-2.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-semibold text-xs cursor-pointer"
          >
            大型ドリルで強行突破 ({drillingProgress}%)
          </button>
        </div>
      </div>
    </div>
  );
};
