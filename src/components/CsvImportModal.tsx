import { useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, FileUp, Upload, X } from 'lucide-react';
import type { Card, DeckData } from '../types';
import {
  parseDeckCsvFile,
  parseDeckCsvText,
  type DeckCsvImportResult,
} from '../utils/deckCsv';

interface CsvImportModalProps {
  cardMap: Map<string, Card>;
  onImportConfirm: (
    name: string,
    zones: DeckData['zones'],
    trumpCardId: string | null,
  ) => void;
  onClose: () => void;
}

/**
 * 対戦シミュレーターや他端末から出力したCSVを読み込んでデッキを復元するモーダル
 * UTF-8 / Shift-JIS、2〜5列、c付き/なしコードすべて自動判別
 */
export function CsvImportModal({
  cardMap,
  onImportConfirm,
  onClose,
}: CsvImportModalProps) {
  const [deckName, setDeckName] = useState('');
  const [rawText, setRawText] = useState('');
  const [preview, setPreview] = useState<DeckCsvImportResult | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFile = async (file: File) => {
    const result = await parseDeckCsvFile(file, cardMap);
    setPreview(result);
    if (!deckName.trim()) {
      setDeckName(result.suggestedName);
    }
  };

  const handleParseText = () => {
    if (!rawText.trim()) return;
    const result = parseDeckCsvText(rawText, cardMap);
    setPreview(result);
    if (!deckName.trim()) {
      setDeckName('インポートデッキ');
    }
  };

  const handleApply = () => {
    if (!preview || !preview.ok) return;
    onImportConfirm(
      deckName.trim() || 'インポートデッキ',
      preview.zones,
      preview.trumpCardId,
    );
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-t-2xl border border-slate-200 bg-white shadow-2xl sm:rounded-2xl dark:border-slate-700 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <FileUp className="h-4 w-4 text-indigo-500" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              デッキ CSV インポート
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 overflow-y-auto p-4">
          {/* ファイルドロップエリア */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              const file = e.dataTransfer.files[0];
              if (file) void handleFile(file);
            }}
            onClick={() => fileInputRef.current?.click()}
            className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-6 text-center transition ${
              dragOver
                ? 'border-indigo-500 bg-indigo-500/10'
                : 'border-slate-300 bg-slate-50 hover:border-indigo-400 dark:border-slate-700 dark:bg-slate-950/60'
            }`}
          >
            <Upload className="mb-2 h-7 w-7 text-indigo-500" />
            <div className="text-xs font-bold text-slate-800 dark:text-slate-200">
              CSVファイルをドラッグ＆ドロップ、またはタップして選択
            </div>
            <p className="mt-1 text-[11px] text-slate-500">
              UTF-8 / Shift-JIS、2〜5列（シミュレーター・スプシ形式）すべて自動対応
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv,text/plain"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleFile(file);
              }}
            />
          </div>

          {/* テキスト直接貼り付け */}
          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                または CSVテキストを直接貼り付け
              </label>
              <button
                type="button"
                onClick={handleParseText}
                disabled={!rawText.trim()}
                className="rounded-lg bg-slate-200 px-2.5 py-1 text-[11px] font-bold text-slate-800 hover:bg-slate-300 disabled:opacity-40 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                テキストを解析
              </button>
            </div>
            <textarea
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              rows={4}
              placeholder="ゾーン,識別コード,カード名,画像URL,切り札&#10;メインデッキ,28d9,ヨビニオン・マルル,..."
              className="w-full rounded-xl border border-slate-300 bg-slate-50 p-2.5 font-mono text-[11px] dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          {/* 解析結果プレビュー */}
          {preview && (
            <div
              className={`space-y-2 rounded-xl border p-3 text-xs ${
                preview.ok
                  ? 'border-emerald-500/40 bg-emerald-500/10'
                  : 'border-rose-500/40 bg-rose-500/10'
              }`}
            >
              <div className="flex items-center gap-1.5 font-bold">
                {preview.ok ? (
                  <>
                    <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                    <span className="text-emerald-700 dark:text-emerald-300">
                      {preview.importedCount} 枚のカードを認識しました
                    </span>
                  </>
                ) : (
                  <>
                    <AlertCircle className="h-4 w-4 text-rose-500" />
                    <span className="text-rose-700 dark:text-rose-300">
                      有効なカード行を読み込めませんでした
                    </span>
                  </>
                )}
              </div>

              {preview.ok && (
                <div className="flex flex-wrap gap-3 text-[11px] text-slate-700 dark:text-slate-300">
                  <span>
                    メイン:{' '}
                    {preview.zones.deck.reduce((s, e) => s + e.count, 0)}枚
                  </span>
                  <span>
                    超次元:{' '}
                    {preview.zones.hyperSpatial.reduce((s, e) => s + e.count, 0)}枚
                  </span>
                  <span>
                    GR: {preview.zones.gr.reduce((s, e) => s + e.count, 0)}枚
                  </span>
                  <span>
                    外部:{' '}
                    {preview.zones.external.reduce((s, e) => s + e.count, 0)}枚
                  </span>
                </div>
              )}

              {preview.skippedErrors.length > 0 && (
                <div className="max-h-24 overflow-y-auto rounded-lg bg-black/15 p-2 text-[10px] text-amber-700 dark:text-amber-300">
                  {preview.skippedErrors.map((err, idx) => (
                    <div key={idx}>・{err}</div>
                  ))}
                </div>
              )}

              {preview.ok && (
                <div className="pt-1">
                  <label className="mb-1 block text-[11px] font-semibold">
                    取り込み後のデッキ名
                  </label>
                  <input
                    type="text"
                    value={deckName}
                    onChange={(e) => setDeckName(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold dark:border-slate-700 dark:bg-slate-900"
                  />
                </div>
              )}
            </div>
          )}

          {/* 確定ボタン */}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              キャンセル
            </button>
            <button
              type="button"
              disabled={!preview || !preview.ok}
              onClick={handleApply}
              className="rounded-xl bg-indigo-600 px-5 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-indigo-500 disabled:opacity-40"
            >
              デッキとして読み込んで保存
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
