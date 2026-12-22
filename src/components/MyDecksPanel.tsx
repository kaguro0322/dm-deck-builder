import { useMemo, useState } from 'react';
import {
  Copy,
  FileDown,
  FilePlus2,
  FileUp,
  FolderOpen,
  Pencil,
  Search,
  Trash2,
} from 'lucide-react';
import type { Card, CivilizationKey, DeckData } from '../types';
import { getZoneCardCount } from '../utils/deckRules';
import { CardImage } from './CardImage';
import { CivilizationDots } from './CivilizationBadge';

interface MyDecksPanelProps {
  savedDecks: DeckData[];
  currentDeckId: string;
  cardMap: Map<string, Card>;
  onLoadDeck: (deckId: string) => void;
  onNewDeck: () => void;
  onDuplicateDeck: (deck: DeckData) => void;
  onRenameDeck: (deckId: string, newName: string) => void;
  onDeleteDeck: (deckId: string) => void;
  onExportDeck: (deck: DeckData) => void;
  onOpenImport: () => void;
}

function formatDate(iso: string): string {
  try {
    const d = new Date(iso);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    return `${y}/${m}/${day} ${hh}:${mm}`;
  } catch {
    return '';
  }
}

/**
 * 端末ローカル（IndexedDB）に保存された過去デッキ一覧の管理パネル
 */
export function MyDecksPanel({
  savedDecks,
  currentDeckId,
  cardMap,
  onLoadDeck,
  onNewDeck,
  onDuplicateDeck,
  onRenameDeck,
  onDeleteDeck,
  onExportDeck,
  onOpenImport,
}: MyDecksPanelProps) {
  const [search, setSearch] = useState('');

  const filteredDecks = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return savedDecks;
    return savedDecks.filter((d) => d.name.toLowerCase().includes(q));
  }, [savedDecks, search]);

  return (
    <div className="flex h-full flex-col bg-slate-50 dark:bg-slate-950">
      {/* ヘッダー操作群 */}
      <div className="space-y-2 border-b border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              マイデッキ（端末保存: {savedDecks.length} 件）
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              ブラウザのキャッシュがある限りいつでも呼び出して編集できます
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onOpenImport}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <FileUp className="h-3.5 w-3.5" />
              CSV読込
            </button>
            <button
              type="button"
              onClick={onNewDeck}
              className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-indigo-500"
            >
              <FilePlus2 className="h-3.5 w-3.5" />
              新規
            </button>
          </div>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="保存済みデッキ名で絞り込み..."
            className="w-full rounded-lg border border-slate-300 bg-slate-50 py-1.5 pr-3 pl-8 text-xs dark:border-slate-700 dark:bg-slate-950"
          />
        </div>
      </div>

      {/* デッキ一覧 */}
      <div className="flex-1 space-y-2.5 overflow-y-auto p-3">
        {filteredDecks.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 p-8 text-center text-slate-500 dark:border-slate-800 dark:text-slate-400">
            <FolderOpen className="mb-2 h-8 w-8 opacity-60" />
            <p className="text-sm font-semibold">
              {savedDecks.length === 0
                ? '保存済みデッキはまだありません'
                : '一致するデッキが見つかりません'}
            </p>
            <p className="mt-1 text-xs opacity-80">
              デッキ作成画面の「端末に保存」ボタン、または「CSV読込」から登録できます。
            </p>
          </div>
        ) : (
          filteredDecks.map((d) => {
            const isCurrent = d.id === currentDeckId;
            const coverCardId =
              d.trumpCardId ||
              d.zones.deck[0]?.cardId ||
              d.zones.hyperSpatial[0]?.cardId ||
              d.zones.external[0]?.cardId ||
              d.zones.gr[0]?.cardId;
            const coverCard = coverCardId ? cardMap.get(coverCardId) : undefined;
            const coverEntry = coverCardId
              ? Object.values(d.zones)
                  .flat()
                  .find((e) => e.cardId === coverCardId)
              : undefined;

            // 採用文明セットを算出
            const civSet = new Set<CivilizationKey>();
            for (const entry of d.zones.deck) {
              const card = cardMap.get(entry.cardId);
              if (!card) continue;
              for (const c of card.civilizations) civSet.add(c);
            }

            const mainCount = getZoneCardCount(d, 'deck');
            const hyperCount = getZoneCardCount(d, 'hyperSpatial');
            const grCount = getZoneCardCount(d, 'gr');
            const extCount = getZoneCardCount(d, 'external');

            return (
              <div
                key={d.id}
                className={`flex items-center gap-3 rounded-2xl border p-2.5 transition ${
                  isCurrent
                    ? 'border-indigo-500 bg-indigo-500/10'
                    : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700'
                }`}
              >
                {/* 表紙カードサムネイル */}
                <button
                  type="button"
                  onClick={() => onLoadDeck(d.id)}
                  className="h-18 w-13 shrink-0 overflow-hidden rounded-lg border border-slate-300 bg-slate-200 dark:border-slate-700 dark:bg-slate-950"
                >
                  {coverCard ? (
                    <CardImage
                      card={coverCard}
                      customImageUrl={coverEntry?.customImageUrl}
                      className="h-full w-full"
                      compactFallback
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-[10px] text-slate-400">
                      空
                    </div>
                  )}
                </button>

                {/* デッキ情報 */}
                <button
                  type="button"
                  onClick={() => onLoadDeck(d.id)}
                  className="min-w-0 flex-1 text-left"
                >
                  <div className="flex items-center gap-1.5">
                    {isCurrent && (
                      <span className="shrink-0 rounded bg-indigo-600 px-1.5 py-0.5 text-[9px] font-bold text-white">
                        編集中
                      </span>
                    )}
                    <span className="truncate text-sm font-bold text-slate-900 dark:text-white">
                      {d.name}
                    </span>
                  </div>

                  <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-600 dark:text-slate-400">
                    <CivilizationDots
                      civilizations={Array.from(civSet)}
                      size="xs"
                    />
                    <span className="font-mono font-semibold">
                      メイン {mainCount}
                    </span>
                    {hyperCount > 0 && <span>超次元 {hyperCount}</span>}
                    {grCount > 0 && <span>GR {grCount}</span>}
                    {extCount > 0 && <span>外部 {extCount}</span>}
                  </div>

                  <div className="mt-1 text-[10px] text-slate-400">
                    更新: {formatDate(d.updatedAt)}
                  </div>
                </button>

                {/* 個別操作ボタン */}
                <div className="flex shrink-0 flex-col gap-1 sm:flex-row">
                  <button
                    type="button"
                    onClick={() => onExportDeck(d)}
                    className="rounded-lg border border-slate-300 p-1.5 text-slate-600 hover:bg-indigo-600 hover:text-white dark:border-slate-700 dark:text-slate-300"
                    title="このデッキをCSV出力・共有"
                  >
                    <FileDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDuplicateDeck(d)}
                    className="rounded-lg border border-slate-300 p-1.5 text-slate-600 hover:bg-slate-200 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                    title="デッキを複製"
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const nextName = window.prompt(
                        '新しいデッキ名を入力してください',
                        d.name,
                      );
                      if (nextName !== null && nextName.trim()) {
                        onRenameDeck(d.id, nextName.trim());
                      }
                    }}
                    className="rounded-lg border border-slate-300 p-1.5 text-slate-600 hover:bg-slate-200 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                    title="デッキ名を変更"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (
                        window.confirm(`デッキ「${d.name}」を端末から削除しますか？`)
                      ) {
                        onDeleteDeck(d.id);
                      }
                    }}
                    className="rounded-lg border border-slate-300 p-1.5 text-slate-500 hover:border-rose-500 hover:bg-rose-600 hover:text-white dark:border-slate-700 dark:text-slate-400"
                    title="削除"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
