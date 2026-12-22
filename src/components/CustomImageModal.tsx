import { useState } from 'react';
import { Image as ImageIcon, RotateCcw, X } from 'lucide-react';
import type { Card } from '../types';
import { CardImage } from './CardImage';

interface CustomImageModalProps {
  card: Card;
  currentUrl: string;
  onSave: (url: string) => void;
  onClose: () => void;
}

/**
 * カード個別の別イラスト画像URLを設定・プレビューするモーダル
 * （設定したURLはCSVの「画像URL」列へ出力され、対戦シミュレーターでもそのまま表示される）
 */
export function CustomImageModal({
  card,
  currentUrl,
  onSave,
  onClose,
}: CustomImageModalProps) {
  const [url, setUrl] = useState(currentUrl);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(url.trim());
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <ImageIcon className="h-4 w-4 text-indigo-500" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              別イラスト画像URL設定
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-4">
          <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            対象カード：《{card.name}》
          </div>

          <div className="flex justify-center">
            <div className="aspect-[63/88] w-36 overflow-hidden rounded-xl border border-slate-300 bg-slate-950 shadow dark:border-slate-700">
              <CardImage
                card={card}
                customImageUrl={url}
                className="h-full w-full"
                eager
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              画像URL（空欄にすると標準イラストに戻ります）
            </label>
            <input
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://dm.takaratomy.co.jp/wp-content/card/cardimage/..."
              className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <div className="flex items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={() => setUrl('')}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              標準に戻す
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                キャンセル
              </button>
              <button
                type="submit"
                className="rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-bold text-white hover:bg-indigo-500"
              >
                反映する
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
