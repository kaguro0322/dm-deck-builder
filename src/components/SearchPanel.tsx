import { useState } from 'react';
import {
  LayoutGrid,
  List,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { CIVILIZATIONS } from '../config/appConfig';
import { SORT_OPTIONS } from '../config/cardSchema';
import type {
  CardSearchFilter,
  CardSortKey,
  CivilizationKey,
  CivilizationMatchMode,
  MasterOptions,
  MulticolorFilterMode,
} from '../types';
import { countActiveFilters } from '../utils/cardSearch';

export type SearchViewMode = 'grid' | 'list';
export type GridDensity = 'compact' | 'normal' | 'large';

interface SearchPanelProps {
  filter: CardSearchFilter;
  onChangeFilter: (updater: (prev: CardSearchFilter) => CardSearchFilter) => void;
  onResetFilter: () => void;
  masterOptions: MasterOptions;
  totalCount: number;
  filteredCount: number;
  viewMode: SearchViewMode;
  onChangeViewMode: (mode: SearchViewMode) => void;
  gridDensity: GridDensity;
  onChangeGridDensity: (density: GridDensity) => void;
}

/**
 * カード検索バー・クイック文明フィルタ・折りたたみ詳細フィルタパネル
 */
export function SearchPanel({
  filter,
  onChangeFilter,
  onResetFilter,
  masterOptions,
  totalCount,
  filteredCount,
  viewMode,
  onChangeViewMode,
  gridDensity,
  onChangeGridDensity,
}: SearchPanelProps) {
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [keywordSearch, setKeywordSearch] = useState('');
  const [typeSearch, setTypeSearch] = useState('');

  const activeCount = countActiveFilters(filter);

  const toggleIncludeCiv = (civ: CivilizationKey) => {
    onChangeFilter((prev) => {
      const exists = prev.includeCivs.includes(civ);
      return {
        ...prev,
        includeCivs: exists
          ? prev.includeCivs.filter((c) => c !== civ)
          : [...prev.includeCivs, civ],
      };
    });
  };

  const toggleExcludeCiv = (civ: CivilizationKey) => {
    onChangeFilter((prev) => {
      const exists = prev.excludeCivs.includes(civ);
      return {
        ...prev,
        excludeCivs: exists
          ? prev.excludeCivs.filter((c) => c !== civ)
          : [...prev.excludeCivs, civ],
      };
    });
  };

  const toggleKeyword = (kw: string) => {
    onChangeFilter((prev) => {
      const exists = prev.keywords.includes(kw);
      return {
        ...prev,
        keywords: exists
          ? prev.keywords.filter((k) => k !== kw)
          : [...prev.keywords, kw],
      };
    });
  };

  const toggleCardType = (ct: string) => {
    onChangeFilter((prev) => {
      const exists = prev.cardTypes.includes(ct);
      return {
        ...prev,
        cardTypes: exists
          ? prev.cardTypes.filter((t) => t !== ct)
          : [...prev.cardTypes, ct],
      };
    });
  };

  const toggleRarity = (r: string) => {
    onChangeFilter((prev) => {
      const exists = prev.rarities.includes(r);
      return {
        ...prev,
        rarities: exists
          ? prev.rarities.filter((x) => x !== r)
          : [...prev.rarities, r],
      };
    });
  };

  const filteredKeywords = masterOptions.keywords
    .filter((k) =>
      keywordSearch.trim()
        ? k.toLowerCase().includes(keywordSearch.trim().toLowerCase())
        : true,
    )
    .slice(0, 40);

  const filteredTypes = masterOptions.cardTypes
    .filter((t) =>
      typeSearch.trim()
        ? t.toLowerCase().includes(typeSearch.trim().toLowerCase())
        : true,
    )
    .slice(0, 30);

  return (
    <div className="w-full min-w-0 max-w-full space-y-2.5 overflow-x-hidden border-b border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900/80">
      {/* 1段目：メイン検索バー＋詳細フィルタボタン */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={filter.query}
            onChange={(e) =>
              onChangeFilter((prev) => ({ ...prev, query: e.target.value }))
            }
            placeholder="カード名・よみ・識別コード（例: まるる / 28d9）"
            className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2 pr-8 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
          {filter.query && (
            <button
              type="button"
              onClick={() => onChangeFilter((prev) => ({ ...prev, query: '' }))}
              className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-full p-0.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              aria-label="検索文字をクリア"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => setAdvancedOpen((v) => !v)}
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition active:scale-95 ${
            advancedOpen || activeCount > 0
              ? 'border-indigo-500 bg-indigo-500/15 text-indigo-700 dark:text-indigo-300'
              : 'border-slate-300 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
          }`}
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          <span>詳細</span>
          {activeCount > 0 && (
            <span className="inline-flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-indigo-600 px-1 text-[10px] font-bold text-white">
              {activeCount}
            </span>
          )}
        </button>

        {activeCount > 0 && (
          <button
            type="button"
            onClick={onResetFilter}
            className="inline-flex shrink-0 items-center justify-center rounded-xl border border-slate-300 bg-slate-50 p-2 text-slate-600 transition hover:bg-slate-100 hover:text-rose-600 active:scale-95 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:text-rose-400"
            title="検索条件をすべてクリア"
            aria-label="検索条件リセット"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* 2段目：クイック文明ボタン＆多色トグル */}
      <div className="flex flex-wrap items-center gap-1.5">
        {CIVILIZATIONS.map((civ) => {
          const active = filter.includeCivs.includes(civ.key);
          return (
            <button
              key={civ.key}
              type="button"
              onClick={() => toggleIncludeCiv(civ.key)}
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-bold transition active:scale-95 ${
                active
                  ? `${civ.bgClass} ${civ.textClass} ${civ.borderClass} shadow-sm ring-2 ${civ.ringClass}`
                  : 'border-slate-300 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-300 dark:hover:bg-slate-700'
              }`}
            >
              <span
                className="h-2 w-2 rounded-full ring-1 ring-black/20"
                style={{ backgroundColor: active ? 'currentColor' : civ.hex }}
              />
              {civ.label}
            </button>
          );
        })}

        <div className="ml-auto flex items-center rounded-lg border border-slate-300 bg-slate-100 p-0.5 text-[11px] dark:border-slate-700 dark:bg-slate-950">
          {(
            [
              ['all', '全て'],
              ['mono', '単色'],
              ['multi', '多色'],
            ] as [MulticolorFilterMode, string][]
          ).map(([mode, label]) => (
            <button
              key={mode}
              type="button"
              onClick={() =>
                onChangeFilter((prev) => ({ ...prev, multicolorMode: mode }))
              }
              className={`rounded-md px-2 py-0.5 font-medium transition ${
                filter.multicolorMode === mode
                  ? 'bg-white text-indigo-600 shadow-xs dark:bg-indigo-600 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* 詳細フィルタ展開領域 */}
      {advancedOpen && (
        <div className="max-h-[55vh] space-y-3 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-800 dark:bg-slate-950/90">
          {/* 文明一致モード & 除外文明 */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <div className="mb-1.5 font-semibold text-slate-700 dark:text-slate-300">
                文明の一致条件
              </div>
              <div className="inline-flex rounded-lg border border-slate-300 bg-white p-0.5 dark:border-slate-700 dark:bg-slate-900">
                {(
                  [
                    ['or', 'いずれかを含む (OR)'],
                    ['and', 'すべて含む (AND)'],
                    ['exact', '完全一致'],
                  ] as [CivilizationMatchMode, string][]
                ).map(([mode, label]) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() =>
                      onChangeFilter((prev) => ({ ...prev, civMatchMode: mode }))
                    }
                    className={`rounded-md px-2 py-1 text-[11px] font-medium transition ${
                      filter.civMatchMode === mode
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-1.5 font-semibold text-slate-700 dark:text-slate-300">
                除外文明（多色含む除外）
              </div>
              <div className="flex flex-wrap gap-1">
                {CIVILIZATIONS.map((civ) => {
                  const excluded = filter.excludeCivs.includes(civ.key);
                  return (
                    <button
                      key={civ.key}
                      type="button"
                      onClick={() => toggleExcludeCiv(civ.key)}
                      className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold transition ${
                        excluded
                          ? 'border-rose-500 bg-rose-600 text-white line-through'
                          : 'border-slate-300 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                      }`}
                    >
                      {civ.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* 効果テキスト & 種族 */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
                効果テキスト（スペース区切りAND）
              </label>
              <input
                type="text"
                value={filter.effectQuery}
                onChange={(e) =>
                  onChangeFilter((prev) => ({
                    ...prev,
                    effectQuery: e.target.value,
                  }))
                }
                placeholder="例: 墓地 召喚 / マナ 2枚"
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
              />
            </div>

            <div>
              <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
                種族（部分一致）
              </label>
              <input
                type="text"
                list="dm-race-datalist"
                value={filter.raceQuery}
                onChange={(e) =>
                  onChangeFilter((prev) => ({
                    ...prev,
                    raceQuery: e.target.value,
                  }))
                }
                placeholder="例: ドラゴン / アビス / スノーフェアリー"
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
              />
              <datalist id="dm-race-datalist">
                {masterOptions.races.slice(0, 150).map((r) => (
                  <option key={r} value={r} />
                ))}
              </datalist>
            </div>
          </div>

          {/* コスト範囲 & パワー範囲 */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
                コスト範囲（ツインパクトは上面/下面どちらでもヒット）
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  inputMode="numeric"
                  value={filter.minCost}
                  onChange={(e) =>
                    onChangeFilter((prev) => ({
                      ...prev,
                      minCost: e.target.value,
                    }))
                  }
                  placeholder="最小"
                  className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                />
                <span className="text-slate-400">〜</span>
                <input
                  type="number"
                  inputMode="numeric"
                  value={filter.maxCost}
                  onChange={(e) =>
                    onChangeFilter((prev) => ({
                      ...prev,
                      maxCost: e.target.value,
                    }))
                  }
                  placeholder="最大"
                  className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                />
              </div>
              <div className="mt-1 flex flex-wrap gap-1">
                {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => {
                  const isExact =
                    filter.minCost === String(n) && filter.maxCost === String(n);
                  return (
                    <button
                      key={n}
                      type="button"
                      onClick={() =>
                        onChangeFilter((prev) => ({
                          ...prev,
                          minCost: isExact ? '' : String(n),
                          maxCost: isExact ? '' : String(n),
                        }))
                      }
                      className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                        isExact
                          ? 'bg-indigo-600 text-white'
                          : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {n}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
                パワー範囲
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  step={1000}
                  inputMode="numeric"
                  value={filter.minPower}
                  onChange={(e) =>
                    onChangeFilter((prev) => ({
                      ...prev,
                      minPower: e.target.value,
                    }))
                  }
                  placeholder="最小 (例: 3000)"
                  className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                />
                <span className="text-slate-400">〜</span>
                <input
                  type="number"
                  step={1000}
                  inputMode="numeric"
                  value={filter.maxPower}
                  onChange={(e) =>
                    onChangeFilter((prev) => ({
                      ...prev,
                      maxPower: e.target.value,
                    }))
                  }
                  placeholder="最大 (例: 12000)"
                  className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                />
              </div>
            </div>
          </div>

          {/* 殿堂区分 & 収録弾 */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
                殿堂区分
              </label>
              <select
                value={filter.hallOfFame}
                onChange={(e) =>
                  onChangeFilter((prev) => ({
                    ...prev,
                    hallOfFame: e.target.value,
                  }))
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="">すべて</option>
                {masterOptions.hallOfFames.map((h) => (
                  <option key={h} value={h}>
                    {h}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
                収録弾
              </label>
              <select
                value={filter.setName}
                onChange={(e) =>
                  onChangeFilter((prev) => ({
                    ...prev,
                    setName: e.target.value,
                  }))
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="">すべて（全収録弾）</option>
                {masterOptions.setNames.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* 検索用キーワード（複数選択） */}
          <div>
            <div className="mb-1 flex items-center justify-between gap-2">
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                キーワード効果（複数選択可）
              </span>
              <input
                type="text"
                value={keywordSearch}
                onChange={(e) => setKeywordSearch(e.target.value)}
                placeholder="キーワード絞り込み..."
                className="w-36 rounded border border-slate-300 bg-white px-2 py-0.5 text-[11px] dark:border-slate-700 dark:bg-slate-900"
              />
            </div>
            {filter.keywords.length > 0 && (
              <div className="mb-1.5 flex flex-wrap gap-1">
                {filter.keywords.map((kw) => (
                  <button
                    key={kw}
                    type="button"
                    onClick={() => toggleKeyword(kw)}
                    className="inline-flex items-center gap-1 rounded-full bg-indigo-600 px-2 py-0.5 text-[11px] font-medium text-white"
                  >
                    {kw}
                    <X className="h-3 w-3" />
                  </button>
                ))}
              </div>
            )}
            <div className="flex max-h-24 flex-wrap gap-1 overflow-y-auto rounded-lg border border-slate-200 bg-white p-1.5 dark:border-slate-800 dark:bg-slate-900">
              {filteredKeywords.map((kw) => {
                const active = filter.keywords.includes(kw);
                return (
                  <button
                    key={kw}
                    type="button"
                    onClick={() => toggleKeyword(kw)}
                    className={`rounded-md px-2 py-0.5 text-[11px] transition ${
                      active
                        ? 'bg-indigo-600 font-semibold text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                    }`}
                  >
                    {kw}
                  </button>
                );
              })}
            </div>
          </div>

          {/* カード種別（複数選択） */}
          <div>
            <div className="mb-1 flex items-center justify-between gap-2">
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                カード種別（複数選択可）
              </span>
              <input
                type="text"
                value={typeSearch}
                onChange={(e) => setTypeSearch(e.target.value)}
                placeholder="種別絞り込み..."
                className="w-36 rounded border border-slate-300 bg-white px-2 py-0.5 text-[11px] dark:border-slate-700 dark:bg-slate-900"
              />
            </div>
            <div className="flex max-h-24 flex-wrap gap-1 overflow-y-auto rounded-lg border border-slate-200 bg-white p-1.5 dark:border-slate-800 dark:bg-slate-900">
              {filteredTypes.map((ct) => {
                const active = filter.cardTypes.includes(ct);
                return (
                  <button
                    key={ct}
                    type="button"
                    onClick={() => toggleCardType(ct)}
                    className={`rounded-md px-2 py-0.5 text-[11px] transition ${
                      active
                        ? 'bg-indigo-600 font-semibold text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                    }`}
                  >
                    {ct}
                  </button>
                );
              })}
            </div>
          </div>

          {/* レアリティ（複数選択） */}
          <div>
            <div className="mb-1 font-semibold text-slate-700 dark:text-slate-300">
              レアリティ
            </div>
            <div className="flex flex-wrap gap-1">
              {masterOptions.rarities.map((r) => {
                const active = filter.rarities.includes(r);
                return (
                  <button
                    key={r}
                    type="button"
                    onClick={() => toggleRarity(r)}
                    className={`rounded-md px-2 py-0.5 text-[11px] font-medium transition ${
                      active
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-200 text-slate-700 hover:bg-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                    }`}
                  >
                    {r}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* 3段目：該当件数・ソート・表示切替 */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="font-medium text-slate-600 dark:text-slate-400">
          <span className="font-bold text-slate-900 dark:text-white">
            {filteredCount.toLocaleString()}
          </span>{' '}
          / {totalCount.toLocaleString()} 件
        </div>

        <div className="flex items-center gap-1.5">
          <select
            value={filter.sortKey}
            onChange={(e) =>
              onChangeFilter((prev) => ({
                ...prev,
                sortKey: e.target.value as CardSortKey,
              }))
            }
            className="min-w-0 max-w-full rounded-lg border border-slate-300 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            aria-label="並び替え"
          >
            {SORT_OPTIONS.map((opt) => (
              <option key={opt.key} value={opt.key}>
                {opt.label}
              </option>
            ))}
          </select>

          {viewMode === 'grid' && (
            <div className="hidden items-center rounded-lg border border-slate-300 bg-slate-100 p-0.5 text-[10px] sm:inline-flex dark:border-slate-700 dark:bg-slate-950">
              {(
                [
                  ['compact', '小'],
                  ['normal', '中'],
                  ['large', '大'],
                ] as [GridDensity, string][]
              ).map(([d, label]) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => onChangeGridDensity(d)}
                  className={`rounded px-1.5 py-0.5 font-semibold ${
                    gridDensity === d
                      ? 'bg-white text-indigo-600 shadow-xs dark:bg-slate-700 dark:text-white'
                      : 'text-slate-500'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          )}

          <div className="inline-flex rounded-lg border border-slate-300 bg-slate-100 p-0.5 dark:border-slate-700 dark:bg-slate-950">
            <button
              type="button"
              onClick={() => onChangeViewMode('grid')}
              className={`rounded p-1 ${
                viewMode === 'grid'
                  ? 'bg-white text-indigo-600 shadow-xs dark:bg-slate-700 dark:text-white'
                  : 'text-slate-500'
              }`}
              title="画像グリッド表示"
              aria-label="画像グリッド表示"
            >
              <LayoutGrid className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onChangeViewMode('list')}
              className={`rounded p-1 ${
                viewMode === 'list'
                  ? 'bg-white text-indigo-600 shadow-xs dark:bg-slate-700 dark:text-white'
                  : 'text-slate-500'
              }`}
              title="リスト表示"
              aria-label="リスト表示"
            >
              <List className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
