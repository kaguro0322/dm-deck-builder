import { useState } from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  ChevronDown,
  ChevronUp,
  CopyPlus,
  FileDown,
  Image as ImageIcon,
  Info,
  LayoutGrid,
  List,
  Minus,
  Plus,
  Redo2,
  Save,
  Star,
  Trash2,
  Undo2,
} from 'lucide-react';
import { DECK_ZONES } from '../config/appConfig';
import type { DeckSortMode } from '../hooks/useDeckEditor';
import type {
  Card,
  DeckData,
  DeckValidationWarning,
  DeckZoneKey,
} from '../types';
import {
  getExpectedMainDeckCount,
  getZoneCardCount,
} from '../utils/deckRules';
import { CardImage } from './CardImage';
import { CivilizationDots } from './CivilizationBadge';
import { CustomImageModal } from './CustomImageModal';

interface DeckPanelProps {
  deck: DeckData;
  cardMap: Map<string, Card>;
  activeZone: DeckZoneKey;
  onChangeActiveZone: (zone: DeckZoneKey) => void;
  warnings: DeckValidationWarning[];
  isDirty: boolean;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onChangeDeckName: (name: string) => void;
  onChangeCount: (zone: DeckZoneKey, cardId: string, delta: number) => void;
  onRemoveCard: (zone: DeckZoneKey, cardId: string) => void;
  onToggleTrump: (cardId: string) => void;
  onSetCustomImage: (zone: DeckZoneKey, cardId: string, url: string) => void;
  onSortZone: (zone: DeckZoneKey, mode: DeckSortMode) => void;
  onClearZone: (zone?: DeckZoneKey) => void;
  onSaveDeck: (asCopy?: boolean) => void;
  onOpenExport: () => void;
  onSelectCard: (card: Card) => void;
  getRulingCount?: (card: Card) => number;
}

/**
 * デッキ編集パネル（4ゾーン切替・ビジュアル/リスト切替・切り札指定・警告表示・保存/CSV出力）
 */
export function DeckPanel({
  deck,
  cardMap,
  activeZone,
  onChangeActiveZone,
  warnings,
  isDirty,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onChangeDeckName,
  onChangeCount,
  onRemoveCard,
  onToggleTrump,
  onSetCustomImage,
  onSortZone,
  onClearZone,
  onSaveDeck,
  onOpenExport,
  onSelectCard,
  getRulingCount,
}: DeckPanelProps) {
  const [viewMode, setViewMode] = useState<'visual' | 'list'>('visual');
  const [warningsExpanded, setWarningsExpanded] = useState(false);
  const [customImageTarget, setCustomImageTarget] = useState<{
    zone: DeckZoneKey;
    card: Card;
    currentUrl: string;
  } | null>(null);

  const expectedMain = getExpectedMainDeckCount(deck, cardMap);
  const entries = deck.zones[activeZone];
  const warningOnlyList = warnings.filter((w) => w.severity === 'warning');
  const infoList = warnings.filter((w) => w.severity === 'info');

  const getZoneTargetText = (zoneKey: DeckZoneKey): string => {
    const count = getZoneCardCount(deck, zoneKey);
    if (zoneKey === 'deck') return `${count}/${expectedMain}`;
    if (zoneKey === 'hyperSpatial') return `${count}/8`;
    if (zoneKey === 'gr') return `${count}/12`;
    return `${count}/1`;
  };

  return (
    <div className="flex h-full flex-col bg-slate-50 dark:bg-slate-950">
      {/* 上部：デッキ名・保存・Undo/Redo・CSV出力 */}
      <div className="space-y-2 border-b border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={deck.name}
            onChange={(e) => onChangeDeckName(e.target.value)}
            placeholder="デッキ名を入力..."
            className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-sm font-bold text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />

          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            className="rounded-lg border border-slate-300 p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-35 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            title="元に戻す"
            aria-label="元に戻す"
          >
            <Undo2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onRedo}
            disabled={!canRedo}
            className="rounded-lg border border-slate-300 p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-35 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            title="やり直す"
            aria-label="やり直す"
          >
            <Redo2 className="h-4 w-4" />
          </button>
        </div>

        {/* 主要アクションボタン行 */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => onSaveDeck(false)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition active:scale-95 ${
              isDirty
                ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                : 'border border-slate-300 bg-slate-100 text-slate-700 hover:bg-slate-200 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
            }`}
          >
            <Save className="h-3.5 w-3.5" />
            {isDirty ? '端末に保存*' : '保存済み'}
          </button>

          <button
            type="button"
            onClick={() => onSaveDeck(true)}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-slate-100 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-200 active:scale-95 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            title="現在の内容で別名コピーとして保存"
          >
            <CopyPlus className="h-3.5 w-3.5" />
            <span>別名保存</span>
          </button>

          <button
            type="button"
            onClick={onOpenExport}
            className="ml-auto inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white shadow-xs transition hover:bg-indigo-500 active:scale-95"
          >
            <FileDown className="h-3.5 w-3.5" />
            CSV出力・共有
          </button>
        </div>

        {/* 4ゾーンタブ */}
        <div className="grid grid-cols-4 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-950">
          {DECK_ZONES.map((z) => {
            const active = activeZone === z.key;
            const count = getZoneCardCount(deck, z.key);
            const isMainExact = z.key === 'deck' && count === expectedMain;
            return (
              <button
                key={z.key}
                type="button"
                onClick={() => onChangeActiveZone(z.key)}
                className={`flex flex-col items-center rounded-lg px-1 py-1.5 text-[11px] font-bold transition ${
                  active
                    ? 'bg-white text-indigo-600 shadow-xs dark:bg-indigo-600 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                <span>{z.shortLabel}</span>
                <span
                  className={`font-mono text-[10px] ${
                    active
                      ? 'opacity-95'
                      : isMainExact
                        ? 'text-emerald-500'
                        : 'opacity-75'
                  }`}
                >
                  {getZoneTargetText(z.key)}
                </span>
              </button>
            );
          })}
        </div>

        {/* 参考警告バッジバー（クリックで詳細展開・操作はブロックしない） */}
        {(warningOnlyList.length > 0 || infoList.length > 0) && (
          <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 text-xs">
            <button
              type="button"
              onClick={() => setWarningsExpanded((v) => !v)}
              className="flex w-full items-center justify-between gap-2 px-3 py-1.5 text-left font-semibold text-amber-800 dark:text-amber-300"
            >
              <span className="flex items-center gap-1.5">
                {warningOnlyList.length > 0 ? (
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-500" />
                ) : (
                  <Info className="h-3.5 w-3.5 shrink-0 text-sky-400" />
                )}
                {warningOnlyList.length > 0
                  ? `参考警告 ${warningOnlyList.length} 件（編集・CSV出力は可能）`
                  : `案内 ${infoList.length} 件`}
              </span>
              {warningsExpanded ? (
                <ChevronUp className="h-4 w-4 shrink-0" />
              ) : (
                <ChevronDown className="h-4 w-4 shrink-0" />
              )}
            </button>
            {warningsExpanded && (
              <ul className="space-y-1 border-t border-amber-500/20 px-3 py-2 text-[11px]">
                {warnings.map((w) => (
                  <li
                    key={w.id}
                    className={`flex items-start gap-1.5 ${
                      w.severity === 'info'
                        ? 'text-sky-700 dark:text-sky-300'
                        : 'text-amber-800 dark:text-amber-200'
                    }`}
                  >
                    <span className="mt-0.5 shrink-0">
                      {w.severity === 'info' ? 'ℹ️' : '⚠️'}
                    </span>
                    <span>{w.message}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {/* サブツールバー：並び替え・表示切替・クリア */}
        <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px]">
          <span className="text-slate-500 dark:text-slate-400">
            種別ごとの専用ゾーンへ自動追加
          </span>

          <div className="flex items-center gap-1">
            <div className="inline-flex items-center rounded-lg border border-slate-300 bg-slate-50 px-1.5 py-0.5 dark:border-slate-700 dark:bg-slate-950">
              <ArrowUpDown className="mr-1 h-3 w-3 text-slate-400" />
              <select
                defaultValue=""
                onChange={(e) => {
                  const val = e.target.value as DeckSortMode | '';
                  if (val) {
                    onSortZone(activeZone, val);
                    e.target.value = '';
                  }
                }}
                className="bg-transparent text-[11px] font-medium text-slate-700 focus:outline-none dark:text-slate-300"
                aria-label="デッキ内並び替え"
              >
                <option value="" disabled>
                  並び替え
                </option>
                <option value="cost">コスト順</option>
                <option value="civ">文明順</option>
                <option value="type">種別順</option>
                <option value="name">五十音順</option>
              </select>
            </div>

            <div className="inline-flex rounded-lg border border-slate-300 bg-slate-100 p-0.5 dark:border-slate-700 dark:bg-slate-950">
              <button
                type="button"
                onClick={() => setViewMode('visual')}
                className={`rounded p-1 ${
                  viewMode === 'visual'
                    ? 'bg-white text-indigo-600 shadow-xs dark:bg-slate-700 dark:text-white'
                    : 'text-slate-500'
                }`}
                title="ビジュアル表示"
              >
                <LayoutGrid className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`rounded p-1 ${
                  viewMode === 'list'
                    ? 'bg-white text-indigo-600 shadow-xs dark:bg-slate-700 dark:text-white'
                    : 'text-slate-500'
                }`}
                title="リスト表示"
              >
                <List className="h-3.5 w-3.5" />
              </button>
            </div>

            {entries.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  if (
                    window.confirm(
                      `現在の「${DECK_ZONES.find((z) => z.key === activeZone)?.label}」のカードをすべてクリアしますか？`,
                    )
                  ) {
                    onClearZone(activeZone);
                  }
                }}
                className="rounded-lg border border-slate-300 p-1 text-slate-500 hover:border-rose-500 hover:text-rose-500 dark:border-slate-700"
                title="このゾーンを空にする"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* デッキ内カード一覧 */}
      <div className="flex-1 overflow-y-auto p-3">
        {entries.length === 0 ? (
          <div className="flex h-full min-h-48 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 p-6 text-center text-slate-500 dark:border-slate-800 dark:text-slate-400">
            <p className="text-sm font-semibold">
              {DECK_ZONES.find((z) => z.key === activeZone)?.label}
              はまだ空です
            </p>
            <p className="mt-1 text-xs opacity-80">
              {DECK_ZONES.find((z) => z.key === activeZone)?.description}
            </p>
            <p className="mt-2 text-[11px] opacity-70">
              カード検索の「＋」ボタンから追加するか、上部「CSV読込」から既存デッキを読み込めます。
            </p>
          </div>
        ) : viewMode === 'visual' ? (
          /* ビジュアル表示（カード画像グリッド） */
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-3 xl:grid-cols-4">
            {entries.map((entry) => {
              const card = cardMap.get(entry.cardId);
              if (!card) return null;
              const isTrump = deck.trumpCardId === card.id;
              const rulingCount = getRulingCount ? getRulingCount(card) : 0;

              return (
                <div
                  key={entry.cardId}
                  className={`flex flex-col overflow-hidden rounded-xl border bg-white dark:bg-slate-900 ${
                    isTrump
                      ? 'border-amber-400 ring-2 ring-amber-400/50'
                      : 'border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <div className="relative aspect-[63/88] w-full overflow-hidden bg-slate-950">
                    <button
                      type="button"
                      onClick={() => onSelectCard(card)}
                      className="h-full w-full"
                    >
                      <CardImage
                        card={card}
                        customImageUrl={entry.customImageUrl}
                        className="h-full w-full"
                      />
                    </button>

                    {/* 切り札トグルボタン */}
                    <button
                      type="button"
                      onClick={() => onToggleTrump(card.id)}
                      className={`absolute top-1 left-1 flex h-6 w-6 items-center justify-center rounded-full shadow transition ${
                        isTrump
                          ? 'bg-amber-400 text-amber-950'
                          : 'bg-black/60 text-white/75 hover:bg-black/80 hover:text-amber-300'
                      }`}
                      title={
                        isTrump
                          ? '切り札指定を解除'
                          : '切り札に設定（対戦シミュレーターで演出＆ボイス連動）'
                      }
                    >
                      <Star
                        className={`h-3.5 w-3.5 ${isTrump ? 'fill-current' : ''}`}
                      />
                    </button>

                    {/* 複数面バッジ */}
                    {card.hasMultiFaceImages && (
                      <span className="pointer-events-none absolute bottom-1 left-1 rounded bg-indigo-950/90 px-1 py-0.5 text-[9px] font-bold text-indigo-200 ring-1 ring-indigo-400/40">
                        {card.faces.some((f) => f.label === '合体後')
                          ? '合体'
                          : `${card.faces.length}面`}
                      </span>
                    )}

                    {/* 枚数バッジ */}
                    <span className="pointer-events-none absolute right-1 bottom-1 rounded-md bg-black/80 px-1.5 py-0.5 text-xs font-extrabold text-white ring-1 ring-white/20">
                      ×{entry.count}
                    </span>

                    {/* 公式FAQバッジ */}
                    {rulingCount > 0 && (
                      <button
                        type="button"
                        onClick={() => onSelectCard(card)}
                        className="absolute bottom-1 left-1 rounded bg-emerald-700/90 px-1.5 py-0.5 text-[9px] font-bold text-white shadow ring-1 ring-emerald-300/40 hover:bg-emerald-600"
                        title={`このカードの公式裁定（${rulingCount}件）を見る`}
                      >
                        FAQ {rulingCount}
                      </button>
                    )}

                    {/* 別画像設定ボタン */}
                    <button
                      type="button"
                      onClick={() =>
                        setCustomImageTarget({
                          zone: activeZone,
                          card,
                          currentUrl: entry.customImageUrl ?? '',
                        })
                      }
                      className={`absolute top-1 right-1 flex h-6 w-6 items-center justify-center rounded-full shadow transition ${
                        entry.customImageUrl
                          ? 'bg-indigo-600 text-white'
                          : 'bg-black/60 text-white/75 hover:bg-black/80'
                      }`}
                      title="別イラスト画像URLを設定"
                    >
                      <ImageIcon className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {/* カード名＆増減 */}
                  <div className="p-1.5">
                    <button
                      type="button"
                      onClick={() => onSelectCard(card)}
                      className="line-clamp-1 w-full text-left text-[10px] font-bold text-slate-800 hover:text-indigo-500 dark:text-slate-100"
                      title={card.name}
                    >
                      {card.name}
                    </button>
                    <div className="mt-1 flex items-center justify-between gap-1">
                      <button
                        type="button"
                        onClick={() => onChangeCount(activeZone, card.id, -1)}
                        className="flex h-6 flex-1 items-center justify-center rounded bg-slate-200 text-slate-800 hover:bg-rose-600 hover:text-white active:scale-95 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-rose-600"
                        aria-label="1枚減らす"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onChangeCount(activeZone, card.id, 1)}
                        className="flex h-6 flex-1 items-center justify-center rounded bg-indigo-600 text-white hover:bg-indigo-500 active:scale-95"
                        aria-label="1枚増やす"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          /* コンパクトリスト表示 */
          <div className="space-y-1.5">
            {entries.map((entry) => {
              const card = cardMap.get(entry.cardId);
              if (!card) return null;
              const isTrump = deck.trumpCardId === card.id;
              const rulingCount = getRulingCount ? getRulingCount(card) : 0;

              return (
                <div
                  key={entry.cardId}
                  className={`flex items-center gap-2 rounded-xl border bg-white p-1.5 dark:bg-slate-900 ${
                    isTrump
                      ? 'border-amber-400/80 bg-amber-500/5'
                      : 'border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectCard(card)}
                    className="h-11 w-8 shrink-0 overflow-hidden rounded bg-slate-950"
                  >
                    <CardImage
                      card={card}
                      customImageUrl={entry.customImageUrl}
                      className="h-full w-full"
                      compactFallback
                    />
                  </button>

                  <button
                    type="button"
                    onClick={() => onSelectCard(card)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <div className="flex items-center gap-1">
                      <CivilizationDots
                        civilizations={card.civilizations}
                        size="xs"
                      />
                      <span className="truncate text-xs font-bold text-slate-900 dark:text-white">
                        {card.name}
                      </span>
                    </div>
                    <div className="mt-0.5 flex items-center gap-2 text-[10px] text-slate-500 dark:text-slate-400">
                      <span>コスト {card.costRaw || '-'}</span>
                      <span className="font-mono">{card.id}</span>
                      {entry.customImageUrl && (
                        <span className="text-indigo-400">別画像</span>
                      )}
                      {rulingCount > 0 && (
                        <span className="rounded bg-emerald-600/20 px-1 py-0.2 font-bold text-emerald-600 dark:text-emerald-400">
                          FAQ {rulingCount}
                        </span>
                      )}
                    </div>
                  </button>

                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onToggleTrump(card.id)}
                      className={`rounded-md p-1 transition ${
                        isTrump
                          ? 'bg-amber-400/20 text-amber-400'
                          : 'text-slate-400 hover:text-amber-400'
                      }`}
                      title="切り札切替"
                    >
                      <Star
                        className={`h-3.5 w-3.5 ${isTrump ? 'fill-current' : ''}`}
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setCustomImageTarget({
                          zone: activeZone,
                          card,
                          currentUrl: entry.customImageUrl ?? '',
                        })
                      }
                      className={`rounded-md p-1 transition ${
                        entry.customImageUrl
                          ? 'text-indigo-400'
                          : 'text-slate-400 hover:text-indigo-400'
                      }`}
                      title="別画像URL設定"
                    >
                      <ImageIcon className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onChangeCount(activeZone, card.id, -1)}
                      className="flex h-6 w-6 items-center justify-center rounded border border-slate-300 bg-slate-100 text-slate-700 hover:bg-rose-600 hover:text-white dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      <Minus className="h-3 w-3" />
                    </button>
                    <span className="min-w-5 text-center text-xs font-extrabold">
                      {entry.count}
                    </span>
                    <button
                      type="button"
                      onClick={() => onChangeCount(activeZone, card.id, 1)}
                      className="flex h-6 w-6 items-center justify-center rounded bg-indigo-600 text-white hover:bg-indigo-500"
                    >
                      <Plus className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveCard(activeZone, card.id)}
                      className="ml-0.5 rounded p-1 text-slate-400 hover:text-rose-500"
                      title="枠を削除"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 別イラストURL設定モーダル */}
      {customImageTarget && (
        <CustomImageModal
          card={customImageTarget.card}
          currentUrl={customImageTarget.currentUrl}
          onSave={(newUrl) =>
            onSetCustomImage(
              customImageTarget.zone,
              customImageTarget.card.id,
              newUrl,
            )
          }
          onClose={() => setCustomImageTarget(null)}
        />
      )}
    </div>
  );
}
