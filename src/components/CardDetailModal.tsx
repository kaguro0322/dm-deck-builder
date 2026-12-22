import { useEffect, useRef } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Minus,
  Plus,
  Star,
  X,
} from 'lucide-react';
import { ZONE_MAP } from '../config/appConfig';
import type { Card, DeckZoneKey } from '../types';
import { CardImage } from './CardImage';
import { CivilizationPills } from './CivilizationBadge';

interface CardDetailModalProps {
  card: Card | null;
  customImageUrl?: string;
  canPrev: boolean;
  canNext: boolean;
  onPrev: () => void;
  onNext: () => void;
  onClose: () => void;
  getCountInZone: (zone: DeckZoneKey, cardId: string) => number;
  onAddToZone: (card: Card, zone: DeckZoneKey) => void;
  onRemoveFromZone: (zone: DeckZoneKey, cardId: string) => void;
  isTrump: boolean;
  onToggleTrump: (cardId: string) => void;
}

/**
 * カード高解像度プレビュー＆全ステータス・拡張項目表示モーダル
 * キーボード左右キー・スマホ左右スワイプで連続閲覧可能
 */
export function CardDetailModal({
  card,
  customImageUrl,
  canPrev,
  canNext,
  onPrev,
  onNext,
  onClose,
  getCountInZone,
  onAddToZone,
  onRemoveFromZone,
  isTrump,
  onToggleTrump,
}: CardDetailModalProps) {
  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    if (!card) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft' && canPrev) onPrev();
      if (e.key === 'ArrowRight' && canNext) onNext();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [card, canPrev, canNext, onClose, onPrev, onNext]);

  if (!card) return null;

  const extraEntries = Object.entries(card.extraFields);
  const targetZone = card.belongingZone;
  const targetZoneConfig = ZONE_MAP[targetZone];
  const countInTargetZone = getCountInZone(targetZone, card.id);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="relative flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-t-2xl border border-slate-200 bg-white shadow-2xl sm:rounded-2xl dark:border-slate-700 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
        onTouchStart={(e) => {
          touchStartX.current = e.touches[0]?.clientX ?? null;
        }}
        onTouchEnd={(e) => {
          if (touchStartX.current === null) return;
          const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
          const diff = endX - touchStartX.current;
          touchStartX.current = null;
          if (diff > 65 && canPrev) onPrev();
          if (diff < -65 && canNext) onNext();
        }}
      >
        {/* モーダルヘッダー */}
        <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
          <div className="min-w-0">
            <h2 className="truncate text-sm font-bold text-slate-900 sm:text-base dark:text-white">
              {card.name}
            </h2>
            {card.yomi && (
              <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                {card.yomi}
              </p>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={onPrev}
              disabled={!canPrev}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 disabled:opacity-30 dark:text-slate-400 dark:hover:bg-slate-800"
              title="前のカード (←)"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={onNext}
              disabled={!canNext}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 disabled:opacity-30 dark:text-slate-400 dark:hover:bg-slate-800"
              title="次のカード (→)"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="ml-1 rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
              aria-label="閉じる"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* コンテンツ本体 */}
        <div className="grid flex-1 grid-cols-1 gap-4 overflow-y-auto p-4 sm:grid-cols-12">
          {/* 左：カード画像 */}
          <div className="flex flex-col items-center gap-2 sm:col-span-5">
            <div className="aspect-[63/88] w-52 overflow-hidden rounded-xl border border-slate-300 bg-slate-950 shadow-lg sm:w-full dark:border-slate-700">
              <CardImage
                card={card}
                customImageUrl={customImageUrl}
                className="h-full w-full"
                eager
              />
            </div>

            {countInTargetZone > 0 && (
              <button
                type="button"
                onClick={() => onToggleTrump(card.id)}
                className={`inline-flex w-full max-w-52 items-center justify-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition sm:max-w-none ${
                  isTrump
                    ? 'border-amber-400 bg-amber-400/20 text-amber-300'
                    : 'border-slate-300 bg-slate-100 text-slate-700 hover:bg-slate-200 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                }`}
              >
                <Star
                  className={`h-4 w-4 ${isTrump ? 'fill-amber-400 text-amber-400' : ''}`}
                />
                {isTrump ? '切り札に設定中（解除）' : 'このカードを切り札に設定'}
              </button>
            )}
          </div>

          {/* 右：詳細情報＆ゾーン追加 */}
          <div className="space-y-3 sm:col-span-7">
            {/* 基本ステータスグリッド */}
            <div className="flex flex-wrap items-center gap-2">
              <CivilizationPills civilizations={card.civilizations} />
              <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-xs font-bold text-slate-800 dark:bg-slate-800 dark:text-slate-200">
                コスト {card.costRaw || '-'}
              </span>
              {card.powerRaw && (
                <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-xs font-bold text-slate-800 dark:bg-slate-800 dark:text-slate-200">
                  パワー {card.powerRaw}
                </span>
              )}
              {card.hallOfFame !== '通常' && (
                <span className="rounded-full bg-rose-600 px-2.5 py-0.5 text-xs font-bold text-white">
                  {card.hallOfFame}
                </span>
              )}
              {card.copyLimitOverride === Number.POSITIVE_INFINITY && (
                <span className="rounded-full bg-emerald-600/20 px-2.5 py-0.5 text-xs font-bold text-emerald-500 ring-1 ring-emerald-500/40">
                  4枚超採用OK
                </span>
              )}
            </div>

            <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-800 dark:bg-slate-950/60">
              <div>
                <dt className="text-[10px] text-slate-500">カード種別</dt>
                <dd className="font-semibold text-slate-900 dark:text-slate-100">
                  {card.cardType || '-'}
                </dd>
              </div>
              <div>
                <dt className="text-[10px] text-slate-500">所属ゾーン</dt>
                <dd className="font-semibold text-indigo-600 dark:text-indigo-400">
                  {card.belongingZoneLabel}
                </dd>
              </div>
              <div className="col-span-2">
                <dt className="text-[10px] text-slate-500">種族</dt>
                <dd className="font-semibold text-slate-900 dark:text-slate-100">
                  {card.race || '-'}
                </dd>
              </div>
              <div>
                <dt className="text-[10px] text-slate-500">収録弾 / レアリティ</dt>
                <dd className="font-semibold text-slate-900 dark:text-slate-100">
                  {card.setName || '-'} / {card.rarity || '-'}
                </dd>
              </div>
              <div>
                <dt className="text-[10px] text-slate-500">識別コード</dt>
                <dd className="font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                  {card.id}
                </dd>
              </div>
            </dl>

            {/* キーワード効果 */}
            {card.keywords.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {card.keywords.map((kw) => (
                  <span
                    key={kw}
                    className="rounded-md bg-indigo-500/15 px-2 py-0.5 text-[11px] font-semibold text-indigo-700 dark:text-indigo-300"
                  >
                    {kw}
                  </span>
                ))}
              </div>
            )}

            {/* カード効果全文 */}
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950/60">
              <div className="mb-1 text-[11px] font-bold text-slate-500">
                カード効果
              </div>
              <p className="whitespace-pre-wrap text-xs leading-relaxed text-slate-800 dark:text-slate-200">
                {card.effect || '（効果テキストなし）'}
              </p>
            </div>

            {/* 将来スプレッドシートへ追加された拡張項目の自動表示領域 */}
            {extraEntries.length > 0 && (
              <div className="rounded-xl border border-indigo-500/30 bg-indigo-500/5 p-3">
                <div className="mb-1.5 text-[11px] font-bold text-indigo-500">
                  追加情報（拡張項目）
                </div>
                <dl className="grid grid-cols-2 gap-2 text-xs">
                  {extraEntries.map(([key, val]) => (
                    <div key={key}>
                      <dt className="text-[10px] text-slate-500">{key}</dt>
                      <dd className="font-medium text-slate-900 dark:text-slate-100">
                        {val}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}

            {/* 所属ゾーン専用の追加・枚数調整コントロール（他ゾーンへの誤登録を防止） */}
            <div className="rounded-xl border border-indigo-500/40 bg-indigo-500/10 p-3">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900 dark:text-white">
                    {targetZoneConfig.label} へ追加・枚数調整
                  </div>
                  <div className="mt-0.5 text-[10px] text-slate-500 dark:text-slate-400">
                    このカードは「{targetZoneConfig.label}」専用です
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onRemoveFromZone(targetZone, card.id)}
                    disabled={countInTargetZone === 0}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 transition hover:bg-rose-600 hover:text-white disabled:opacity-30 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    aria-label="1枚減らす"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="min-w-6 text-center text-sm font-extrabold text-slate-900 dark:text-white">
                    {countInTargetZone}
                  </span>
                  <button
                    type="button"
                    onClick={() => onAddToZone(card, targetZone)}
                    className="flex h-8 w-9 items-center justify-center rounded-lg bg-indigo-600 text-white shadow-xs transition hover:bg-indigo-500 active:scale-95"
                    aria-label="1枚追加"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
