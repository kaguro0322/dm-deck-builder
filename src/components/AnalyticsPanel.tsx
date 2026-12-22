import { useMemo, useState } from 'react';
import { BarChart3, Shield } from 'lucide-react';
import { CIVILIZATIONS, MULTICOLOR_HEX } from '../config/appConfig';
import type { Card, CivilizationKey, DeckData } from '../types';
import {
  computeDeckAnalytics,
  type ManaCurveMode,
} from '../utils/deckAnalytics';
import { getTotalDeckCount, getZoneCardCount } from '../utils/deckRules';

interface AnalyticsPanelProps {
  deck: DeckData;
  cardMap: Map<string, Card>;
}

const SERIES_ORDER: { key: CivilizationKey | '多色'; label: string; color: string }[] = [
  ...CIVILIZATIONS.map((c) => ({ key: c.key, label: c.label, color: c.hex })),
  { key: '多色', label: '多色', color: MULTICOLOR_HEX },
];

/**
 * デッキ分析パネル（文明バランス・積み上げマナカーブ・カード種別・受け札集計）
 */
export function AnalyticsPanel({ deck, cardMap }: AnalyticsPanelProps) {
  const [curveMode, setCurveMode] = useState<ManaCurveMode>('primary');

  const stats = useMemo(
    () => computeDeckAnalytics(deck, cardMap, curveMode),
    [deck, cardMap, curveMode],
  );

  const totalAllZones = getTotalDeckCount(deck);

  return (
    <div className="space-y-4 overflow-y-auto p-3 sm:p-4">
      {/* サマリーカード行 */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-[11px] text-slate-500">メイン / 合計</div>
          <div className="mt-0.5 text-lg font-extrabold text-slate-900 dark:text-white">
            {stats.mainCount}
            <span className="ml-1 text-xs font-medium text-slate-400">
              / 全{totalAllZones}枚
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-[11px] text-slate-500">平均コスト</div>
          <div className="mt-0.5 text-lg font-extrabold text-indigo-600 dark:text-indigo-400">
            {stats.averageCost !== null ? stats.averageCost.toFixed(2) : '-'}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-[11px] text-slate-500">多色 / 単色</div>
          <div className="mt-0.5 text-lg font-extrabold text-amber-500">
            {stats.multicolorCount}
            <span className="ml-1 text-xs font-medium text-slate-400">
              / {stats.monoCount}
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-1 text-[11px] text-slate-500">
            <Shield className="h-3 w-3 text-sky-400" />
            ST / GS
          </div>
          <div className="mt-0.5 text-lg font-extrabold text-sky-500">
            {stats.shieldTriggerCount}
            <span className="ml-1 text-xs font-medium text-slate-400">
              / {stats.guardStrikeCount}
            </span>
          </div>
        </div>
      </div>

      {/* コスト別・文明別 積み上げマナカーブ */}
      <div className="rounded-2xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
            <BarChart3 className="h-4 w-4 text-indigo-500" />
            マナカーブ（メインデッキ）
          </div>

          <div className="inline-flex rounded-lg border border-slate-300 bg-slate-100 p-0.5 text-[10px] dark:border-slate-700 dark:bg-slate-950">
            <button
              type="button"
              onClick={() => setCurveMode('primary')}
              className={`rounded px-2 py-0.5 font-semibold ${
                curveMode === 'primary'
                  ? 'bg-white text-indigo-600 shadow-xs dark:bg-indigo-600 dark:text-white'
                  : 'text-slate-500'
              }`}
            >
              上面基準
            </button>
            <button
              type="button"
              onClick={() => setCurveMode('all_faces')}
              className={`rounded px-2 py-0.5 font-semibold ${
                curveMode === 'all_faces'
                  ? 'bg-white text-indigo-600 shadow-xs dark:bg-indigo-600 dark:text-white'
                  : 'text-slate-500'
              }`}
            >
              下面コスト含む
            </button>
          </div>
        </div>

        {/* 積み上げ棒グラフ */}
        <div className="flex h-44 items-end gap-1.5 pt-5 pb-1">
          {stats.manaCurve.map((bucket) => {
            const heightPct =
              bucket.total > 0
                ? Math.max(8, Math.round((bucket.total / stats.maxManaBucketTotal) * 100))
                : 0;
            return (
              <div
                key={bucket.costKey}
                className="flex h-full flex-1 flex-col items-center justify-end"
              >
                <span className="mb-1 font-mono text-[10px] font-bold text-slate-500 dark:text-slate-400">
                  {bucket.total > 0 ? bucket.total : ''}
                </span>
                <div className="flex w-full max-w-9 flex-1 items-end justify-center">
                  {bucket.total > 0 ? (
                    <div
                      className="flex w-full flex-col-reverse overflow-hidden rounded-t-md shadow-xs transition-all duration-200"
                      style={{ height: `${heightPct}%` }}
                      title={`コスト${bucket.label}: ${bucket.total}枚`}
                    >
                      {SERIES_ORDER.map((s) => {
                        const val = bucket.byCiv[s.key];
                        if (val <= 0) return null;
                        const segPct = (val / bucket.total) * 100;
                        return (
                          <div
                            key={s.key}
                            style={{
                              height: `${segPct}%`,
                              backgroundColor: s.color,
                            }}
                            title={`${s.label}: ${val}枚`}
                          />
                        );
                      })}
                    </div>
                  ) : (
                    <div className="h-0.5 w-full rounded bg-slate-200 dark:bg-slate-800" />
                  )}
                </div>
                <span className="mt-1.5 font-mono text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                  {bucket.label}
                </span>
              </div>
            );
          })}
        </div>

        {/* 凡例 */}
        <div className="mt-2.5 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 border-t border-slate-100 pt-2 text-[10px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
          {SERIES_ORDER.map((s) => (
            <span key={s.key} className="inline-flex items-center gap-1">
              <span
                className="h-2.5 w-2.5 rounded-xs"
                style={{ backgroundColor: s.color }}
              />
              {s.label}
            </span>
          ))}
        </div>
      </div>

      {/* 文明別枚数（メインデッキ） */}
      <div className="rounded-2xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-2.5 flex items-center justify-between text-xs font-bold text-slate-900 dark:text-white">
          <span>文明別枚数（多色は各文明へ重複加算）</span>
          <span className="font-normal text-[11px] text-slate-500">
            メイン {stats.mainCount} 枚中
          </span>
        </div>
        <div className="space-y-2">
          {CIVILIZATIONS.map((civ) => {
            const count = stats.civCounts[civ.key];
            const pct =
              stats.mainCount > 0
                ? Math.round((count / stats.mainCount) * 100)
                : 0;
            return (
              <div key={civ.key} className="flex items-center gap-2 text-xs">
                <span className="w-9 shrink-0 font-bold text-slate-700 dark:text-slate-300">
                  {civ.label}
                </span>
                <div className="h-3 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div
                    className="h-full rounded-full transition-all duration-200"
                    style={{
                      width: `${Math.min(100, pct)}%`,
                      backgroundColor: civ.hex,
                    }}
                  />
                </div>
                <span className="w-16 shrink-0 text-right font-mono text-[11px] font-bold text-slate-700 dark:text-slate-300">
                  {count}枚 ({pct}%)
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* カード種別内訳 ＆ ゾーン別構成 */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-2 text-xs font-bold text-slate-900 dark:text-white">
            カード種別内訳（メイン）
          </div>
          {stats.typeBreakdown.length === 0 ? (
            <p className="text-xs text-slate-500">カードが登録されていません</p>
          ) : (
            <div className="space-y-1.5 text-xs">
              {stats.typeBreakdown.map((item) => (
                <div
                  key={item.label}
                  className="flex items-center justify-between"
                >
                  <span className="text-slate-600 dark:text-slate-300">
                    {item.label}
                  </span>
                  <span className="font-mono font-bold text-slate-900 dark:text-white">
                    {item.count} 枚
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-2 text-xs font-bold text-slate-900 dark:text-white">
            ゾーン別枚数
          </div>
          <div className="space-y-1.5 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-600 dark:text-slate-300">
                メインデッキ
              </span>
              <span className="font-mono font-bold">
                {getZoneCardCount(deck, 'deck')} 枚
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600 dark:text-slate-300">
                超次元ゾーン
              </span>
              <span className="font-mono font-bold">
                {getZoneCardCount(deck, 'hyperSpatial')} 枚
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600 dark:text-slate-300">
                GRゾーン
              </span>
              <span className="font-mono font-bold">
                {getZoneCardCount(deck, 'gr')} 枚
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600 dark:text-slate-300">
                外部ゾーン
              </span>
              <span className="font-mono font-bold">
                {getZoneCardCount(deck, 'external')} 枚
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
