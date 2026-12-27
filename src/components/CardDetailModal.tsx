import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ExternalLink,
  Maximize2,
  Minus,
  Plus,
  RotateCw,
  Scale,
  Search,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import { ZONE_MAP } from '../config/appConfig';
import type { Card, DeckZoneKey } from '../types';
import type {
  CardFaqRole,
  RulebookDatabase,
} from '../types/ruling';
import {
  buildOfficialQaSearchUrl,
  getAutoRuleHintsForCard,
  getRulingsForCard,
} from '../utils/rulebookParser';
import { CardImage } from './CardImage';
import { CivilizationPills } from './CivilizationBadge';
import { FormattedCardEffect } from './FormattedCardEffect';
import type { RulingSubTab } from './RulingSearchPanel';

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
  rulebook?: RulebookDatabase | null;
  onOpenRulingSearch?: (mode: RulingSubTab, query: string) => void;
}

const ROLE_META: Record<
  CardFaqRole,
  { label: string; badgeClass: string }
> = {
  target: {
    label: '該当裁定',
    badgeClass:
      'bg-indigo-600/15 text-indigo-700 ring-1 ring-indigo-500/30 dark:text-indigo-300',
  },
  similar: {
    label: '類似例',
    badgeClass:
      'bg-amber-500/15 text-amber-700 ring-1 ring-amber-500/35 dark:text-amber-300',
  },
  referenced: {
    label: '参照',
    badgeClass:
      'bg-emerald-500/15 text-emerald-700 ring-1 ring-emerald-500/35 dark:text-emerald-300',
  },
};

const INITIAL_MODAL_FAQ_LIMIT = 10;

const HINT_TONE_CLASS = {
  amber: 'border-amber-500/35 bg-amber-500/8 text-amber-800 dark:text-amber-300',
  indigo: 'border-indigo-500/35 bg-indigo-500/8 text-indigo-800 dark:text-indigo-300',
  emerald:
    'border-emerald-500/35 bg-emerald-500/8 text-emerald-800 dark:text-emerald-300',
  rose: 'border-rose-500/35 bg-rose-500/8 text-rose-800 dark:text-rose-300',
  sky: 'border-sky-500/35 bg-sky-500/8 text-sky-800 dark:text-sky-300',
  purple: 'border-purple-500/35 bg-purple-500/8 text-purple-800 dark:text-purple-300',
} as const;

/**
 * カード高解像度プレビュー＆全ステータス・拡張項目・公式裁定／ルールヒント表示モーダル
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
  rulebook = null,
  onOpenRulingSearch,
}: CardDetailModalProps) {
  const touchStartX = useRef<number | null>(null);
  const [activeFaceIndex, setActiveFaceIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [expandedFaqIds, setExpandedFaqIds] = useState<Record<string, boolean>>({});
  const [expandedHintIds, setExpandedHintIds] = useState<Record<string, boolean>>({});
  const [modalFaqLimit, setModalFaqLimit] = useState(INITIAL_MODAL_FAQ_LIMIT);

  const cardRulings = useMemo(
    () => getRulingsForCard(rulebook, card),
    [rulebook, card],
  );
  const autoHints = useMemo(
    () => getAutoRuleHintsForCard(rulebook, card),
    [rulebook, card],
  );

  // カード切替時：面選択とライトボックスをリセットし、先頭の公式FAQだけ開いた状態にする
  useEffect(() => {
    setActiveFaceIndex(0);
    setLightboxOpen(false);
    setModalFaqLimit(INITIAL_MODAL_FAQ_LIMIT);
  }, [card?.id]);

  useEffect(() => {
    if (!card) return;
    if (cardRulings.length > 0) {
      setExpandedFaqIds({ [cardRulings[0].faq.qaId]: true });
    } else {
      setExpandedFaqIds({});
    }
    setExpandedHintIds({});
  }, [card?.id, cardRulings]);

  useEffect(() => {
    if (!card) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (lightboxOpen) {
          setLightboxOpen(false);
        } else {
          onClose();
        }
        return;
      }
      if (lightboxOpen) {
        if (
          (e.key === ' ' || e.key === 'f' || e.key === 'F') &&
          card.faces.length > 1
        ) {
          e.preventDefault();
          setActiveFaceIndex((prev) => (prev + 1) % card.faces.length);
        }
        return;
      }
      if (e.key === 'ArrowLeft' && canPrev) onPrev();
      if (e.key === 'ArrowRight' && canNext) onNext();
      if ((e.key === 'f' || e.key === 'F') && card.faces.length > 1) {
        setActiveFaceIndex((prev) => (prev + 1) % card.faces.length);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [card, canPrev, canNext, lightboxOpen, onClose, onPrev, onNext]);

  if (!card) return null;

  const faces = card.faces;
  const safeFaceIdx = Math.min(activeFaceIndex, Math.max(0, faces.length - 1));
  const activeFace = faces[safeFaceIdx] ?? faces[0];
  const hasMultipleFaces = faces.length > 1;
  const isWideLike =
    activeFace?.faceSize === 'wide' ||
    (safeFaceIdx > 0 &&
      (card.cardType.includes('キング・セル') ||
        card.cardType.includes('サイキック・スーパー・クリーチャー')));

  const extraEntries = Object.entries(card.extraFields);
  const targetZone = card.belongingZone;
  const targetZoneConfig = ZONE_MAP[targetZone];
  const countInTargetZone = getCountInZone(targetZone, card.id);
  const primarySearchName = card.name.split(' / ')[0]?.trim() || card.name;

  const cycleFace = () => {
    if (!hasMultipleFaces) return;
    setActiveFaceIndex((prev) => (prev + 1) % faces.length);
  };

  const toggleFaq = (qaId: string) => {
    setExpandedFaqIds((prev) => ({ ...prev, [qaId]: !prev[qaId] }));
  };

  const toggleHint = (hintId: string) => {
    setExpandedHintIds((prev) => ({ ...prev, [hintId]: !prev[hintId] }));
  };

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
          if (lightboxOpen || touchStartX.current === null) return;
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
              {hasMultipleFaces && activeFace?.name ? activeFace.name : card.name}
            </h2>
            {(hasMultipleFaces && activeFace?.name !== card.name) || card.yomi ? (
              <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                {hasMultipleFaces && activeFace?.name !== card.name
                  ? card.name
                  : card.yomi}
              </p>
            ) : null}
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
          {/* 左：カード画像＆面切替（PCではスクロール時も固定表示） */}
          <div className="flex flex-col items-center gap-2.5 sm:sticky sm:top-0 sm:col-span-5 sm:self-start">
            {/* 複数面 / ハイパーモード / 合体後 切替タブ */}
            {hasMultipleFaces && (
              <div className="flex w-full flex-wrap items-center justify-center gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-950">
                {faces.map((f, idx) => {
                  const active = idx === safeFaceIdx;
                  return (
                    <button
                      key={f.index}
                      type="button"
                      onClick={() => setActiveFaceIndex(idx)}
                      className={`inline-flex flex-1 items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-bold whitespace-nowrap transition active:scale-95 ${
                        active
                          ? f.isHyperMode
                            ? 'bg-gradient-to-r from-amber-500 to-rose-500 text-white shadow-sm'
                            : 'bg-indigo-600 text-white shadow-sm'
                          : 'text-slate-600 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:bg-slate-800'
                      }`}
                    >
                      {f.isHyperMode && <Sparkles className="h-3 w-3" />}
                      {f.label}
                    </button>
                  );
                })}
              </div>
            )}

            {/* カード画像表示枠（横長・大型・合体後画像も見切れずに全体表示） */}
            <div
              className={`group relative w-full overflow-hidden rounded-xl border bg-slate-950 shadow-lg transition-all ${
                activeFace?.isHyperMode
                  ? 'border-amber-400 ring-2 ring-amber-400/40'
                  : 'border-slate-300 dark:border-slate-700'
              } ${
                isWideLike
                  ? 'aspect-[4/3] max-w-full'
                  : 'aspect-[63/88] w-56 sm:w-full'
              }`}
            >
              <button
                type="button"
                onClick={() => setLightboxOpen(true)}
                className="flex h-full w-full items-center justify-center p-1"
                title="タップして画像を拡大表示"
              >
                <CardImage
                  card={card}
                  customImageUrl={customImageUrl}
                  faceIndex={safeFaceIdx}
                  fit="contain"
                  className="h-full w-full"
                  eager
                />
              </button>

              {activeFace?.isHyperMode && (
                <div className="pointer-events-none absolute top-2 left-2 inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-amber-500 to-rose-500 px-2.5 py-0.5 text-[10px] font-extrabold text-white shadow">
                  <Sparkles className="h-3 w-3" />
                  ハイパーモード
                </div>
              )}

              <div className="absolute right-2 bottom-2 flex items-center gap-1.5">
                {card.hasMultiFaceImages && (
                  <button
                    type="button"
                    onClick={cycleFace}
                    className="inline-flex items-center gap-1 rounded-full bg-indigo-600/95 px-2.5 py-1 text-[11px] font-bold text-white shadow-md backdrop-blur-xs transition hover:bg-indigo-500 active:scale-95"
                    title="次の面へ切り替え (F)"
                  >
                    <RotateCw className="h-3.5 w-3.5" />
                    面切替
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setLightboxOpen(true)}
                  className="flex h-7 w-7 items-center justify-center rounded-full bg-black/75 text-white shadow-md backdrop-blur-xs transition hover:bg-black active:scale-95"
                  title="画像を大きく見る"
                  aria-label="画像を拡大表示"
                >
                  <Maximize2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {countInTargetZone > 0 && (
              <button
                type="button"
                onClick={() => onToggleTrump(card.id)}
                className={`inline-flex w-full max-w-56 items-center justify-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition sm:max-w-none ${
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

          {/* 右：詳細情報＆裁定・ルール＆ゾーン追加 */}
          <div className="space-y-3 sm:col-span-7">
            {/* 基本ステータスグリッド */}
            <div className="flex flex-wrap items-center gap-2">
              <CivilizationPills civilizations={card.civilizations} />
              <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-xs font-bold text-slate-800 dark:bg-slate-800 dark:text-slate-200">
                コスト {card.costRaw || '-'}
              </span>
              {activeFace?.powerRaw && (
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                    activeFace.isHyperMode
                      ? 'bg-gradient-to-r from-amber-500 to-rose-500 text-white shadow-xs'
                      : 'bg-slate-200 text-slate-800 dark:bg-slate-800 dark:text-slate-200'
                  }`}
                >
                  {hasMultipleFaces ? `${activeFace.label} ` : ''}パワー{' '}
                  {activeFace.powerRaw}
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

            {/* 複数面・ハイパーモードの面別パワー一覧（クリックでその面へ切替） */}
            {hasMultipleFaces && (
              <div className="rounded-xl border border-indigo-500/30 bg-indigo-500/5 p-2.5">
                <div className="mb-1.5 text-[10px] font-bold text-indigo-600 dark:text-indigo-400">
                  各面の詳細（タップして画像・パワー切替）
                </div>
                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                  {faces.map((f, idx) => {
                    const active = idx === safeFaceIdx;
                    return (
                      <button
                        key={f.index}
                        type="button"
                        onClick={() => setActiveFaceIndex(idx)}
                        className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-left text-xs transition ${
                          active
                            ? 'border-indigo-500 bg-indigo-600/15 font-bold text-slate-900 dark:text-white'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-indigo-400 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1 text-[10px] font-bold text-indigo-500 dark:text-indigo-400">
                            <span>{f.label}</span>
                            {f.faceSize !== 'normal' && (
                              <span className="rounded bg-slate-200 px-1 text-[9px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                                {f.faceSize === 'wide' ? '横長' : '大型'}
                              </span>
                            )}
                          </div>
                          <div className="truncate text-[11px]">{f.name}</div>
                        </div>
                        <div className="shrink-0 font-mono text-xs font-extrabold text-slate-900 dark:text-slate-100">
                          {f.powerRaw ? `P ${f.powerRaw}` : '-'}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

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
              <div className="mb-1.5 text-[11px] font-bold text-slate-500">
                カード効果
              </div>
              <FormattedCardEffect
                effect={card.effect}
                emptyText="（効果テキストなし）"
              />
            </div>

            {/* 所属ゾーン専用の追加・枚数調整コントロール（操作しやすい位置に配置） */}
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

            {/* 公式裁定（FAQ）＆ 関連ルールヒント */}
            <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950/60">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <Scale className="h-4 w-4 text-indigo-500" />
                  <span className="text-xs font-bold text-slate-900 dark:text-white">
                    公式裁定・関連ルール
                  </span>
                  {cardRulings.length > 0 && (
                    <span className="rounded-full bg-indigo-600 px-1.5 py-0.5 text-[10px] font-extrabold text-white">
                      FAQ {cardRulings.length}件
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  {onOpenRulingSearch && (
                    <button
                      type="button"
                      onClick={() => {
                        onOpenRulingSearch('faq', primarySearchName);
                        onClose();
                      }}
                      className="inline-flex items-center gap-1 rounded-md border border-indigo-500/35 bg-indigo-500/10 px-2 py-1 text-[10px] font-bold text-indigo-700 transition hover:bg-indigo-500/20 dark:text-indigo-300"
                    >
                      <Search className="h-3 w-3" />
                      裁定検索で開く
                    </button>
                  )}
                  <a
                    href={buildOfficialQaSearchUrl(primarySearchName)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2 py-1 text-[10px] font-bold text-slate-700 transition hover:border-indigo-500 hover:text-indigo-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                  >
                    公式Q&A検索
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </div>

              {/* 1. このカードに紐付いた公式FAQ（該当・類似例・参照） */}
              {cardRulings.length > 0 ? (
                <div className="space-y-1.5">
                  {cardRulings.slice(0, modalFaqLimit).map(({ faq, roles }) => {
                    const isOpen = Boolean(expandedFaqIds[faq.qaId]);
                    return (
                      <div
                        key={faq.qaId}
                        className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
                      >
                        <button
                          type="button"
                          onClick={() => toggleFaq(faq.qaId)}
                          className="flex w-full items-start justify-between gap-2 p-2.5 text-left transition hover:bg-slate-50 dark:hover:bg-slate-800/60"
                        >
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-1">
                              {roles.map((r) => (
                                <span
                                  key={r}
                                  className={`rounded px-1.5 py-0.2 text-[9px] font-bold ${ROLE_META[r].badgeClass}`}
                                >
                                  {ROLE_META[r].label}
                                </span>
                              ))}
                              <span className="font-mono text-[10px] font-semibold text-slate-500">
                                QA #{faq.qaId}
                              </span>
                              {faq.updatedDate && (
                                <span className="text-[10px] text-slate-400">
                                  ({faq.updatedDate})
                                </span>
                              )}
                            </div>
                            <p
                              className={`text-[11px] leading-snug font-medium text-slate-800 dark:text-slate-200 ${
                                isOpen ? '' : 'line-clamp-2'
                              }`}
                            >
                              Q. {faq.question.replace(/\n+/g, ' ')}
                            </p>
                          </div>
                          {isOpen ? (
                            <ChevronUp className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                          ) : (
                            <ChevronDown className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                          )}
                        </button>

                        {isOpen && (
                          <div className="space-y-2 border-t border-slate-200 bg-emerald-500/5 p-2.5 dark:border-slate-800">
                            <p className="whitespace-pre-wrap text-[11px] leading-relaxed text-slate-900 dark:text-slate-100">
                              <strong className="mr-1 text-emerald-700 dark:text-emerald-400">
                                A.
                              </strong>
                              {faq.answer}
                            </p>
                            <div className="flex flex-wrap items-center justify-between gap-1.5 pt-0.5">
                              <div className="flex flex-wrap items-center gap-1">
                                {faq.relatedRuleIds.map((ref) => (
                                  <button
                                    key={ref}
                                    type="button"
                                    onClick={() => {
                                      if (onOpenRulingSearch) {
                                        onOpenRulingSearch('rules', ref);
                                        onClose();
                                      }
                                    }}
                                    className="rounded border border-slate-300 bg-white px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-700 hover:border-indigo-500 hover:text-indigo-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                                  >
                                    [{ref}]
                                  </button>
                                ))}
                              </div>
                              <a
                                href={faq.sourceUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-[10px] font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                              >
                                公式ページで確認
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                  {cardRulings.length > modalFaqLimit && (
                    <button
                      type="button"
                      onClick={() => setModalFaqLimit((n) => n + 20)}
                      className="w-full rounded-lg border border-slate-300 bg-white py-1.5 text-[11px] font-bold text-indigo-600 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-indigo-400"
                    >
                      さらに表示（残り {cardRulings.length - modalFaqLimit} 件）
                    </button>
                  )}
                </div>
              ) : (
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  ローカル収録済みの個別FAQはまだありません。上の「公式Q&A検索」からタカラトミー公式サイトを直接確認できます。
                </p>
              )}

              {/* 2. 効果テキストから自動判定された関連総合ルールヒント */}
              {autoHints.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  <div className="flex items-center gap-1 text-[10px] font-bold text-slate-500 dark:text-slate-400">
                    <BookOpen className="h-3 w-3" />
                    効果テキストに関連する公式総合ルール（{rulebook?.meta.rulesVersion || 'Ver.1.55'}）
                  </div>
                  {autoHints.map((hint) => {
                    const isOpen = Boolean(expandedHintIds[hint.id]);
                    return (
                      <div
                        key={hint.id}
                        className={`rounded-lg border p-2 ${HINT_TONE_CLASS[hint.tone]}`}
                      >
                        <button
                          type="button"
                          onClick={() => toggleHint(hint.id)}
                          className="flex w-full items-center justify-between gap-2 text-left"
                        >
                          <span className="text-[11px] font-bold">{hint.label}</span>
                          <span className="inline-flex shrink-0 items-center gap-0.5 text-[10px] font-semibold opacity-80">
                            {isOpen ? '条文を閉じる' : `条文 (${hint.rules.length})`}
                            {isOpen ? (
                              <ChevronUp className="h-3.5 w-3.5" />
                            ) : (
                              <ChevronDown className="h-3.5 w-3.5" />
                            )}
                          </span>
                        </button>
                        <p className="mt-1 text-[11px] leading-relaxed text-slate-700 dark:text-slate-200">
                          {hint.summary}
                        </p>

                        {isOpen && hint.rules.length > 0 && (
                          <div className="mt-2 space-y-1.5 border-t border-current/15 pt-2">
                            {hint.rules.map((r) => (
                              <div
                                key={r.ruleId}
                                className="rounded-md bg-white/80 p-2 text-[11px] text-slate-800 dark:bg-slate-900/80 dark:text-slate-200"
                              >
                                <div className="mb-0.5 flex items-center justify-between gap-1">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (onOpenRulingSearch) {
                                        onOpenRulingSearch('rules', r.ruleId);
                                        onClose();
                                      }
                                    }}
                                    className="font-mono text-[10px] font-extrabold text-indigo-600 hover:underline dark:text-indigo-400"
                                  >
                                    [{r.ruleId}] {r.sectionTitle}
                                  </button>
                                  <a
                                    href={r.sourceUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-0.5 text-[10px] text-slate-500 hover:text-indigo-500"
                                  >
                                    p.{r.pageNum}
                                    <ExternalLink className="h-2.5 w-2.5" />
                                  </a>
                                </div>
                                <p className="leading-relaxed">{r.text}</p>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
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
          </div>
        </div>
      </div>

      {/* フルスクリーン拡大ライトボックス（横長・合体・3D龍解カードの細部確認用） */}
      {lightboxOpen && (
        <div
          className="fixed inset-0 z-[60] flex flex-col items-center justify-center gap-3 bg-black/92 p-4 backdrop-blur-sm"
          onClick={(e) => {
            e.stopPropagation();
            setLightboxOpen(false);
          }}
        >
          <div
            className="flex w-full max-w-4xl items-center justify-between gap-2 text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="min-w-0">
              <div className="truncate text-sm font-bold">
                {activeFace?.name || card.name}
              </div>
              {activeFace?.powerRaw && (
                <div className="text-xs text-slate-300">
                  {activeFace.label} ・ パワー {activeFace.powerRaw}
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => setLightboxOpen(false)}
              className="rounded-full bg-white/15 p-2 text-white hover:bg-white/25"
              aria-label="拡大表示を閉じる"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div
            className="flex max-h-[75dvh] w-full max-w-4xl flex-1 items-center justify-center"
            onClick={(e) => e.stopPropagation()}
          >
            <CardImage
              card={card}
              customImageUrl={customImageUrl}
              faceIndex={safeFaceIdx}
              fit="contain"
              className="max-h-[75dvh] max-w-full rounded-xl shadow-2xl"
              eager
            />
          </div>

          {hasMultipleFaces && (
            <div
              className="flex flex-wrap items-center justify-center gap-2"
              onClick={(e) => e.stopPropagation()}
            >
              {faces.map((f, idx) => (
                <button
                  key={f.index}
                  type="button"
                  onClick={() => setActiveFaceIndex(idx)}
                  className={`rounded-full px-4 py-1.5 text-xs font-bold transition ${
                    idx === safeFaceIdx
                      ? 'bg-indigo-600 text-white shadow-lg ring-2 ring-white/40'
                      : 'bg-white/15 text-slate-200 hover:bg-white/25'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
