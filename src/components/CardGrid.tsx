import { useEffect, useRef, useState } from 'react';
import { Minus, Plus, SearchX } from 'lucide-react';
import type { Card } from '../types';
import { formatCardEffectPlainText } from '../utils/effectFormatter';
import { CardImage } from './CardImage';
import { CivilizationDots } from './CivilizationBadge';
import type { GridDensity, SearchViewMode } from './SearchPanel';

interface CardGridProps {
  cards: Card[];
  viewMode: SearchViewMode;
  gridDensity: GridDensity;
  getCardCountInDeck: (cardId: string) => number;
  getRulingCount?: (card: Card) => number;
  onAddCard: (card: Card) => void;
  onRemoveOneCard: (card: Card) => void;
  onSelectCard: (card: Card, index: number) => void;
}

const INITIAL_BATCH = 60;
const LOAD_MORE_STEP = 60;

/**
 * 1.2万件以上の検索結果を滑らかに描画する段階的ロード対応カード一覧
 */
export function CardGrid({
  cards,
  viewMode,
  gridDensity,
  getCardCountInDeck,
  getRulingCount,
  onAddCard,
  onRemoveOneCard,
  onSelectCard,
}: CardGridProps) {
  const [visibleCount, setVisibleCount] = useState(INITIAL_BATCH);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  // 検索結果が変わったら表示件数を先頭へリセット
  useEffect(() => {
    setVisibleCount(INITIAL_BATCH);
  }, [cards]);

  // スクロール末尾に到達したら自動で追加読み込み
  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel) return;
    if (visibleCount >= cards.length) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisibleCount((prev) => Math.min(cards.length, prev + LOAD_MORE_STEP));
        }
      },
      { rootMargin: '300px' },
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [cards.length, visibleCount]);

  if (cards.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 px-6 py-20 text-center text-slate-500 dark:text-slate-400">
        <SearchX className="h-10 w-10 opacity-60" />
        <div className="text-sm font-semibold">該当するカードがありません</div>
        <p className="text-xs opacity-80">
          検索キーワードや絞り込み条件を変更してみてください。
        </p>
      </div>
    );
  }

  const visibleCards = cards.slice(0, visibleCount);

  const gridColsClass =
    gridDensity === 'compact'
      ? 'grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-2'
      : gridDensity === 'large'
        ? 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-3 xl:grid-cols-4 gap-3'
        : 'grid-cols-3 sm:grid-cols-4 md:grid-cols-4 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-2.5';

  return (
    <div className="w-full min-w-0 max-w-full overflow-x-hidden p-2.5 sm:p-3">
      {viewMode === 'grid' ? (
        <div className={`grid ${gridColsClass}`}>
          {visibleCards.map((card, idx) => {
            const countInDeck = getCardCountInDeck(card.id);
            const isHallRestricted = card.hallOfFame !== '通常';
            const rulingCount = getRulingCount ? getRulingCount(card) : 0;

            return (
              <div
                key={card.id}
                className={`group relative flex flex-col overflow-hidden rounded-xl border transition ${
                  countInDeck > 0
                    ? 'border-indigo-500/80 bg-indigo-500/5 ring-1 ring-indigo-500/40'
                    : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700'
                }`}
              >
                {/* カード画像（タップで詳細モーダル） */}
                <button
                  type="button"
                  onClick={() => onSelectCard(card, idx)}
                  className="relative aspect-[63/88] w-full overflow-hidden bg-slate-200 text-left dark:bg-slate-950"
                >
                  <CardImage card={card} className="h-full w-full" />

                  {/* 殿堂バッジ / 専用ゾーンバッジ */}
                  <div className="pointer-events-none absolute top-1 left-1 flex flex-col gap-0.5">
                    {isHallRestricted && (
                      <span
                        className={`rounded px-1.5 py-0.5 text-[9px] font-bold text-white shadow ${
                          card.hallOfFame.includes('プレミアム')
                            ? 'bg-rose-600/95'
                            : 'bg-amber-600/95'
                        }`}
                      >
                        {card.hallOfFame.includes('プレミアム')
                          ? 'プレ殿'
                          : card.hallOfFame.includes('コンビ')
                            ? 'コンビ'
                            : '殿堂'}
                      </span>
                    )}
                    {card.belongingZone !== 'deck' && (
                      <span className="rounded bg-slate-900/90 px-1.5 py-0.5 text-[9px] font-bold text-sky-300 shadow ring-1 ring-sky-400/40">
                        {card.belongingZone === 'hyperSpatial'
                          ? '超次元'
                          : card.belongingZone === 'gr'
                            ? 'GR'
                            : '外部'}
                      </span>
                    )}
                    {rulingCount > 0 && (
                      <span className="rounded bg-emerald-700/90 px-1.5 py-0.5 text-[9px] font-bold text-white shadow ring-1 ring-emerald-300/40">
                        FAQ {rulingCount}
                      </span>
                    )}
                    {card.hasMultiFaceImages && (
                      <span className="rounded bg-indigo-950/90 px-1.5 py-0.5 text-[9px] font-bold text-indigo-200 shadow ring-1 ring-indigo-400/40">
                        {card.faces.some((f) => f.label === '合体後')
                          ? '合体'
                          : `${card.faces.length}面`}
                      </span>
                    )}
                  </div>

                  {/* デッキ採用枚数バッジ */}
                  {countInDeck > 0 && (
                    <span className="absolute top-1 right-1 flex h-6 min-w-6 items-center justify-center rounded-full bg-indigo-600 px-1.5 text-xs font-extrabold text-white shadow-md ring-2 ring-white/80 dark:ring-slate-950">
                      ×{countInDeck}
                    </span>
                  )}
                </button>

                {/* 下部カード名＆ワンタップ増減バー */}
                <div className="flex flex-1 flex-col justify-between gap-1 p-1.5">
                  <button
                    type="button"
                    onClick={() => onSelectCard(card, idx)}
                    className="line-clamp-2 text-left text-[11px] font-semibold leading-tight text-slate-800 hover:text-indigo-500 dark:text-slate-100 dark:hover:text-indigo-400"
                    title={card.name}
                  >
                    {card.name}
                  </button>

                  <div className="flex items-center justify-between gap-1 pt-0.5">
                    <div className="flex min-w-0 items-center gap-1 text-[10px] text-slate-500 dark:text-slate-400">
                      <CivilizationDots
                        civilizations={card.civilizations}
                        size="xs"
                      />
                      <span className="truncate font-mono">
                        {card.costRaw || '-'}
                      </span>
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      {countInDeck > 0 && (
                        <button
                          type="button"
                          onClick={() => onRemoveOneCard(card)}
                          className="flex h-6 w-6 items-center justify-center rounded-md border border-slate-300 bg-slate-100 text-slate-700 transition hover:bg-rose-500 hover:text-white active:scale-90 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-rose-500 dark:hover:bg-rose-600"
                          title="デッキから1枚減らす"
                          aria-label={`${card.name}を1枚減らす`}
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onAddCard(card)}
                        className="flex h-6 w-7 items-center justify-center rounded-md bg-indigo-600 text-white shadow-xs transition hover:bg-indigo-500 active:scale-90"
                        title="デッキへ1枚追加"
                        aria-label={`${card.name}を1枚追加`}
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* コンパクトリスト表示（スマホ横幅オーバーフロー・タッチ崩れ防止構造） */
        <div className="w-full min-w-0 space-y-1.5">
          {visibleCards.map((card, idx) => {
            const countInDeck = getCardCountInDeck(card.id);
            const rulingCount = getRulingCount ? getRulingCount(card) : 0;
            const zoneBadge =
              card.belongingZone === 'hyperSpatial'
                ? '超次元'
                : card.belongingZone === 'gr'
                  ? 'GR'
                  : card.belongingZone === 'external'
                    ? '外部'
                    : null;

            return (
              <div
                key={card.id}
                className={`flex w-full min-w-0 items-center gap-2 overflow-hidden rounded-xl border p-2 transition ${
                  countInDeck > 0
                    ? 'border-indigo-500/70 bg-indigo-500/5'
                    : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700'
                }`}
              >
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => onSelectCard(card, idx)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectCard(card, idx);
                    }
                  }}
                  className="h-14 w-10 shrink-0 cursor-pointer overflow-hidden rounded-md bg-slate-200 dark:bg-slate-950"
                >
                  <CardImage
                    card={card}
                    className="h-full w-full"
                    compactFallback
                  />
                </div>

                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => onSelectCard(card, idx)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectCard(card, idx);
                    }
                  }}
                  className="min-w-0 flex-1 cursor-pointer overflow-hidden text-left"
                >
                  <div className="flex min-w-0 items-center gap-1.5">
                    <CivilizationDots
                      civilizations={card.civilizations}
                      size="xs"
                    />
                    <span className="min-w-0 flex-1 truncate text-xs font-bold text-slate-900 dark:text-white">
                      {card.name}
                    </span>
                    {zoneBadge && (
                      <span className="shrink-0 rounded bg-sky-500/20 px-1 py-0.5 text-[9px] font-bold text-sky-400">
                        {zoneBadge}
                      </span>
                    )}
                    {rulingCount > 0 && (
                      <span className="shrink-0 rounded bg-emerald-600/20 px-1 py-0.5 text-[9px] font-bold text-emerald-600 dark:text-emerald-400">
                        FAQ {rulingCount}
                      </span>
                    )}
                    {card.hasMultiFaceImages && (
                      <span className="shrink-0 rounded bg-indigo-500/20 px-1 py-0.5 text-[9px] font-bold text-indigo-500 dark:text-indigo-400">
                        {card.faces.some((f) => f.label === '合体後')
                          ? '合体'
                          : `${card.faces.length}面`}
                      </span>
                    )}
                    {card.hallOfFame !== '通常' && (
                      <span className="shrink-0 rounded bg-amber-600/90 px-1 py-0.5 text-[9px] font-bold text-white">
                        {card.hallOfFame.includes('プレミアム')
                          ? 'プレ殿'
                          : card.hallOfFame.includes('コンビ')
                            ? 'コンビ'
                            : '殿堂'}
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
                    コスト:{card.costRaw || '-'}
                    {card.hasMultiFacePower
                      ? ` / P:${card.faces
                          .map((f) => f.powerRaw)
                          .filter(Boolean)
                          .join('→')}`
                      : card.powerRaw
                        ? ` / P:${card.powerRaw}`
                        : ''}
                    {card.cardType ? ` / ${card.cardType}` : ''}
                    {card.race ? ` / ${card.race}` : ''}
                  </div>
                  {card.effect && (
                    <p className="mt-0.5 line-clamp-2 whitespace-pre-line text-[11px] leading-snug text-slate-500 dark:text-slate-400">
                      {formatCardEffectPlainText(card.effect)}
                    </p>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  {countInDeck > 0 && (
                    <>
                      <button
                        type="button"
                        onClick={() => onRemoveOneCard(card)}
                        className="flex h-8 w-8 touch-manipulation items-center justify-center rounded-lg border border-slate-300 bg-slate-100 text-slate-700 hover:bg-rose-600 hover:text-white active:scale-90 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                        aria-label={`${card.name}を1枚減らす`}
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="min-w-5 text-center text-xs font-bold text-indigo-600 dark:text-indigo-400">
                        {countInDeck}
                      </span>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => onAddCard(card)}
                    className="flex h-8 w-9 touch-manipulation items-center justify-center rounded-lg bg-indigo-600 text-white hover:bg-indigo-500 active:scale-90"
                    aria-label={`${card.name}を${card.belongingZoneLabel}へ1枚追加`}
                    title={`${card.belongingZoneLabel}へ1枚追加`}
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 追加読み込み番兵 */}
      {visibleCount < cards.length && (
        <div
          ref={sentinelRef}
          className="flex items-center justify-center py-6 text-xs text-slate-500"
        >
          <button
            type="button"
            onClick={() =>
              setVisibleCount((prev) =>
                Math.min(cards.length, prev + LOAD_MORE_STEP),
              )
            }
            className="rounded-lg border border-slate-300 px-4 py-1.5 font-medium hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
          >
            さらに表示（残り {(cards.length - visibleCount).toLocaleString()} 件）
          </button>
        </div>
      )}
    </div>
  );
}
