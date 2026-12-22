import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  Share2,
  X,
} from 'lucide-react';
import type { Card, DeckData, DeckValidationWarning } from '../types';
import {
  buildCsvFilename,
  downloadDeckCsv,
  exportDeckToCsv,
  shareDeckCsv,
} from '../utils/deckCsv';
import { getTotalDeckCount } from '../utils/deckRules';

interface CsvExportModalProps {
  deck: DeckData;
  cardMap: Map<string, Card>;
  warnings: DeckValidationWarning[];
  onClose: () => void;
  onNotify: (message: string) => void;
}

/**
 * 対戦シミュレーター完全互換CSV（5列・UTF-8 BOM付き）の出力・コピー・共有モーダル
 */
export function CsvExportModal({
  deck,
  cardMap,
  warnings,
  onClose,
  onNotify,
}: CsvExportModalProps) {
  const [copied, setCopied] = useState(false);

  const csvText = useMemo(
    () => exportDeckToCsv(deck, cardMap, { withBom: false }),
    [deck, cardMap],
  );
  const totalCards = getTotalDeckCount(deck);
  const filename = buildCsvFilename(deck.name);
  const warningOnly = warnings.filter((w) => w.severity === 'warning');
  const canWebShare =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const handleDownload = () => {
    const savedName = downloadDeckCsv(deck, cardMap);
    onNotify(`「${savedName}」をダウンロードしました`);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(csvText);
      setCopied(true);
      onNotify('CSVテキストをクリップボードへコピーしました');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      onNotify('クリップボードへのコピーに失敗しました');
    }
  };

  const handleShare = async () => {
    try {
      const result = await shareDeckCsv(deck, cardMap);
      if (result === 'shared-file') {
        onNotify('CSVファイルを共有しました');
      } else if (result === 'shared-text') {
        onNotify('CSVテキストを共有しました');
      } else {
        onNotify('このブラウザではOS共有に対応していません。ダウンロードかコピーをご利用ください。');
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      onNotify('共有に失敗しました。ダウンロードまたはコピーをご利用ください。');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl border border-slate-200 bg-white shadow-2xl sm:rounded-2xl dark:border-slate-700 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-800">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              CSV 出力・共有（対戦シミュレーター互換）
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {filename} ・ 全 {totalCards} 枚（UTF-8 BOM付き）
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-3 overflow-y-auto p-4">
          {/* 参考警告（出力自体は常に可能） */}
          {warningOnly.length > 0 && (
            <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-200">
              <div className="mb-1 flex items-center gap-1.5 font-bold">
                <AlertTriangle className="h-4 w-4 text-amber-500" />
                参考警告（そのまま出力・共有できます）
              </div>
              <ul className="list-disc space-y-0.5 pl-5 text-[11px]">
                {warningOnly.map((w) => (
                  <li key={w.id}>{w.message}</li>
                ))}
              </ul>
            </div>
          )}

          {/* 出力アクションボタン */}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-indigo-500 active:scale-95"
            >
              <Download className="h-4 w-4" />
              CSVファイル保存
            </button>

            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-slate-100 px-4 py-2.5 text-xs font-bold text-slate-800 transition hover:bg-slate-200 active:scale-95 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4 text-emerald-500" />
                  コピーしました
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" />
                  CSVテキストコピー
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleShare}
              disabled={!canWebShare}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-500/50 bg-emerald-500/15 px-4 py-2.5 text-xs font-bold text-emerald-700 transition hover:bg-emerald-500/25 disabled:opacity-40 active:scale-95 dark:text-emerald-300"
              title={
                canWebShare
                  ? 'LINE・Discord・AirDrop 等へ直接共有'
                  : 'この端末/ブラウザはOS共有非対応です'
              }
            >
              <Share2 className="h-4 w-4" />
              アプリで共有
            </button>
          </div>

          {/* CSVプレビュー */}
          <div>
            <div className="mb-1 text-[11px] font-semibold text-slate-500">
              CSVプレビュー（ゾーン,識別コード,カード名,画像URL,切り札）
            </div>
            <textarea
              readOnly
              value={csvText}
              rows={12}
              className="w-full rounded-xl border border-slate-300 bg-slate-50 p-3 font-mono text-[11px] leading-relaxed text-slate-800 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
