import { BarChart3, FolderHeart, Layers, Scale, Search } from 'lucide-react';
import { ZONE_MAP } from '../config/appConfig';
import type { DeckZoneKey } from '../types';

export type MobileTabKey = 'search' | 'deck' | 'analytics' | 'rulings' | 'saved';

interface MobileNavProps {
  activeTab: MobileTabKey;
  onChangeTab: (tab: MobileTabKey) => void;
  activeZone: DeckZoneKey;
  mainCount: number;
  expectedMain: number;
  totalCount: number;
  warningCount: number;
  savedCount: number;
}

/**
 * スマホ・タブレット縦画面向けの下部ナビゲーション＋コンパクトデッキ状況バー
 */
export function MobileNav({
  activeTab,
  onChangeTab,
  activeZone,
  mainCount,
  expectedMain,
  totalCount,
  warningCount,
  savedCount,
}: MobileNavProps) {
  return (
    <div className="fixed right-0 bottom-0 left-0 z-30 lg:hidden">
      {/* 検索画面のときだけ、現在デッキ枚数をひと目で確認できるミニバーを表示 */}
      {activeTab === 'search' && (
        <button
          type="button"
          onClick={() => onChangeTab('deck')}
          className="flex w-full items-center justify-between border-t border-indigo-500/30 bg-indigo-950/95 px-4 py-2 text-xs text-white backdrop-blur-md"
        >
          <span className="flex items-center gap-2 font-semibold">
            <span className="rounded bg-indigo-500/30 px-1.5 py-0.5 text-[10px] text-indigo-200">
              表示中: {ZONE_MAP[activeZone].shortLabel}
            </span>
            <span>
              メイン{' '}
              <strong
                className={
                  mainCount === expectedMain
                    ? 'text-emerald-400'
                    : 'text-amber-300'
                }
              >
                {mainCount}/{expectedMain}
              </strong>
              <span className="ml-1.5 text-[11px] text-slate-300">
                (計 {totalCount}枚)
              </span>
            </span>
          </span>
          <span className="font-bold text-indigo-300">デッキを見る →</span>
        </button>
      )}

      {/* 下部固定タブバー */}
      <nav className="pb-safe grid grid-cols-5 border-t border-slate-200 bg-white/95 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/95">
        {(
          [
            { key: 'search', label: 'カード検索', icon: Search },
            {
              key: 'deck',
              label: 'デッキ',
              icon: Layers,
              badge: `${mainCount}`,
              hasAlert: warningCount > 0,
            },
            { key: 'analytics', label: '分析', icon: BarChart3 },
            { key: 'rulings', label: '裁定', icon: Scale },
            {
              key: 'saved',
              label: 'マイデッキ',
              icon: FolderHeart,
              badge: savedCount > 0 ? String(savedCount) : undefined,
            },
          ] as {
            key: MobileTabKey;
            label: string;
            icon: typeof Search;
            badge?: string;
            hasAlert?: boolean;
          }[]
        ).map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => onChangeTab(item.key)}
              className={`relative flex flex-col items-center justify-center gap-0.5 py-2 text-[10px] font-bold transition ${
                active
                  ? 'text-indigo-600 dark:text-indigo-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <div className="relative">
                <Icon className="h-5 w-5" />
                {item.badge && (
                  <span
                    className={`absolute -top-1.5 -right-3 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[9px] font-extrabold text-white ${
                      item.hasAlert ? 'bg-amber-500' : 'bg-indigo-600'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </div>
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
