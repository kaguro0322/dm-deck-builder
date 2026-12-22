import {
  FileUp,
  Layers,
  Moon,
  RefreshCw,
  Scale,
  Sun,
} from 'lucide-react';
import type { CardDbSyncMeta } from '../types';
import type { ThemeMode } from '../hooks/useTheme';

interface HeaderProps {
  syncMeta: CardDbSyncMeta | null;
  syncing: boolean;
  onSync: () => void;
  onOpenImport: () => void;
  onOpenRulings?: () => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
}

function formatSyncTime(iso: string): string {
  try {
    const d = new Date(iso);
    const m = d.getMonth() + 1;
    const day = d.getDate();
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    return `${m}/${day} ${hh}:${mm}`;
  } catch {
    return '';
  }
}

/**
 * アプリ上部ヘッダー（ブランド・スプレッドシート同期ステータス・CSV読込・テーマ切替）
 */
export function Header({
  syncMeta,
  syncing,
  onSync,
  onOpenImport,
  onOpenRulings,
  theme,
  onToggleTheme,
}: HeaderProps) {
  return (
    <header className="pt-safe sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/90">
      <div className="mx-auto flex h-13 max-w-[1800px] items-center justify-between gap-2 px-3 sm:px-4">
        {/* ブランドロゴ */}
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 via-purple-500 to-amber-500 text-white shadow-sm">
            <Layers className="h-4.5 w-4.5" />
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-sm font-bold tracking-tight text-slate-900 sm:text-base dark:text-white">
              DM デッキビルダー
            </h1>
            {syncMeta && (
              <p className="hidden truncate text-[11px] text-slate-500 sm:block dark:text-slate-400">
                全 {syncMeta.totalCards.toLocaleString()} 枚 ・ 同期:{' '}
                {formatSyncTime(syncMeta.syncedAt)}
                {syncMeta.extraHeaders.length > 0 && (
                  <span className="ml-1.5 rounded bg-indigo-500/15 px-1 py-0.2 text-[10px] text-indigo-400">
                    +{syncMeta.extraHeaders.length}拡張項目
                  </span>
                )}
              </p>
            )}
          </div>
        </div>

        {/* アクション群 */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {onOpenRulings && (
            <button
              type="button"
              onClick={onOpenRulings}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1.5 text-xs font-medium text-emerald-700 transition hover:bg-emerald-500/20 active:scale-95 dark:text-emerald-300"
              title="公式FAQ裁定・総合ゲームルールを検索する"
            >
              <Scale className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">裁定検索</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenImport}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-100 px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-200 active:scale-95 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            title="CSVファイルまたはテキストからデッキを読み込む"
          >
            <FileUp className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">CSV読込</span>
          </button>

          <button
            type="button"
            onClick={onSync}
            disabled={syncing}
            className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-500/40 bg-indigo-500/10 px-2.5 py-1.5 text-xs font-medium text-indigo-700 transition hover:bg-indigo-500/20 disabled:opacity-50 active:scale-95 dark:text-indigo-300"
            title="Googleスプレッドシートの最新カードリストを同期する"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`}
            />
            <span className="hidden xs:inline">
              {syncing ? '同期中...' : '最新同期'}
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-300 bg-slate-100 text-slate-700 transition hover:bg-slate-200 active:scale-95 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            title={
              theme === 'dark'
                ? 'ライトモードへ切り替え'
                : 'ダークモードへ切り替え'
            }
            aria-label="テーマ切替"
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4 text-amber-400" />
            ) : (
              <Moon className="h-4 w-4 text-indigo-600" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
