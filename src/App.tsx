import { useCallback, useMemo, useState } from 'react';
import {
  AlertCircle,
  BarChart3,
  FolderHeart,
  Layers,
  Loader2,
  RefreshCw,
  Scale,
} from 'lucide-react';
import { AnalyticsPanel } from './components/AnalyticsPanel';
import { CardDetailModal } from './components/CardDetailModal';
import { CardGrid } from './components/CardGrid';
import { CsvExportModal } from './components/CsvExportModal';
import { CsvImportModal } from './components/CsvImportModal';
import { DeckPanel } from './components/DeckPanel';
import { Header } from './components/Header';
import { MobileNav, type MobileTabKey } from './components/MobileNav';
import { MyDecksPanel } from './components/MyDecksPanel';
import {
  RulingSearchPanel,
  type ExternalRulingRequest,
  type RulingSubTab,
} from './components/RulingSearchPanel';
import {
  SearchPanel,
  type GridDensity,
  type SearchViewMode,
} from './components/SearchPanel';
import { useCardDatabase } from './hooks/useCardDatabase';
import { useDeckEditor } from './hooks/useDeckEditor';
import { useRulebookDatabase } from './hooks/useRulebookDatabase';
import { useTheme } from './hooks/useTheme';
import type { Card, CardSearchFilter, DeckData, DeckZoneKey } from './types';
import { createEmptyFilter, searchCards } from './utils/cardSearch';
import {
  getExpectedMainDeckCount,
  getTotalDeckCount,
  getZoneCardCount,
  validateDeck,
} from './utils/deckRules';
import { getRulingCountForCard } from './utils/rulebookParser';

type DesktopRightTab = 'deck' | 'analytics' | 'rulings' | 'saved';

/**
 * DM デッキビルダー メインアプリケーション
 */
export function App() {
  const { theme, toggleTheme } = useTheme();
  const db = useCardDatabase();
  const rulebookDb = useRulebookDatabase();
  const editor = useDeckEditor(db.cardMap);

  const [filter, setFilter] = useState<CardSearchFilter>(() =>
    createEmptyFilter(),
  );
  const [searchViewMode, setSearchViewMode] = useState<SearchViewMode>('grid');
  const [gridDensity, setGridDensity] = useState<GridDensity>('normal');

  // ナビゲーション状態
  const [mobileTab, setMobileTab] = useState<MobileTabKey>('search');
  const [desktopRightTab, setDesktopRightTab] =
    useState<DesktopRightTab>('deck');
  const [externalRulingReq, setExternalRulingReq] =
    useState<ExternalRulingRequest | null>(null);

  const handleOpenRulingSearch = useCallback(
    (mode: RulingSubTab, query: string) => {
      setExternalRulingReq({ mode, query, nonce: Date.now() });
      setDesktopRightTab('rulings');
      setMobileTab('rulings');
    },
    [],
  );

  // モーダル状態
  const [detailState, setDetailState] = useState<{
    card: Card;
    searchIndex: number | null;
  } | null>(null);
  const [exportDeckTarget, setExportDeckTarget] = useState<DeckData | null>(
    null,
  );
  const [importOpen, setImportOpen] = useState(false);

  // トースト通知
  const [toast, setToast] = useState<string | null>(null);
  const notify = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 2600);
  }, []);

  // 高速カード検索
  const filteredCards = useMemo(
    () => searchCards(db.cards, filter),
    [db.cards, filter],
  );

  // デッキの参考警告
  const warnings = useMemo(
    () => validateDeck(editor.deck, db.cardMap),
    [editor.deck, db.cardMap],
  );
  const warningOnlyCount = warnings.filter(
    (w) => w.severity === 'warning',
  ).length;

  const mainCount = getZoneCardCount(editor.deck, 'deck');
  const expectedMain = getExpectedMainDeckCount(editor.deck, db.cardMap);
  const totalCount = getTotalDeckCount(editor.deck);

  // 検索カードからの1枚減算（現在ゾーン優先、なければ存在するゾーンから減算）
  const handleRemoveOneFromSearch = useCallback(
    (card: Card) => {
      const preferredOrder: DeckZoneKey[] = [
        editor.activeZone,
        card.belongingZone,
        'deck',
        'hyperSpatial',
        'gr',
        'external',
      ];
      for (const z of preferredOrder) {
        if (editor.deck.zones[z].some((e) => e.cardId === card.id)) {
          editor.changeCardCount(z, card.id, -1);
          return;
        }
      }
    },
    [editor],
  );

  const handleSync = async () => {
    const ok = await db.syncFromSpreadsheet(false);
    if (ok) {
      notify('スプレッドシートの最新カードリストを反映しました');
    }
  };

  const handleSaveDeck = async (asCopy = false) => {
    const saved = await editor.saveCurrentDeck(asCopy);
    notify(
      asCopy
        ? `「${saved.name}」として別名保存しました`
        : `「${saved.name}」を端末に保存しました`,
    );
  };

  const getCountInZone = useCallback(
    (zone: DeckZoneKey, cardId: string): number => {
      return (
        editor.deck.zones[zone].find((e) => e.cardId === cardId)?.count ?? 0
      );
    },
    [editor.deck.zones],
  );

  const detailCustomImageUrl = useMemo(() => {
    if (!detailState) return undefined;
    for (const entries of Object.values(editor.deck.zones)) {
      const found = entries.find((e) => e.cardId === detailState.card.id);
      if (found?.customImageUrl) return found.customImageUrl;
    }
    return undefined;
  }, [detailState, editor.deck.zones]);

  // 初回ロード画面（キャッシュ未作成時）
  if (db.loading && db.cards.length === 0) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-slate-50 p-6 text-center dark:bg-slate-950">
        <Loader2 className="h-10 w-10 animate-spin text-indigo-500" />
        <div>
          <h1 className="text-base font-bold text-slate-900 dark:text-white">
            スプレッドシートからカードリストを読み込み中...
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            初回のみ数秒かかります。2回目以降は端末キャッシュから即座に起動します。
          </p>
        </div>
      </div>
    );
  }

  // エラー画面（キャッシュもなく初回取得失敗時）
  if (db.error && db.cards.length === 0) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-slate-50 p-6 text-center dark:bg-slate-950">
        <AlertCircle className="h-12 w-12 text-rose-500" />
        <div className="max-w-md space-y-2">
          <h1 className="text-base font-bold text-slate-900 dark:text-white">
            カードデータの読み込みに失敗しました
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            {db.error}
          </p>
        </div>
        <button
          type="button"
          onClick={handleSync}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-indigo-500"
        >
          <RefreshCw className="h-4 w-4" />
          再読み込み
        </button>
      </div>
    );
  }

  return (
    <div className="flex h-dvh w-full max-w-full flex-col overflow-hidden bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <Header
        syncMeta={db.syncMeta}
        syncing={db.syncing}
        onSync={handleSync}
        onOpenImport={() => setImportOpen(true)}
        onOpenRulings={() => {
          setDesktopRightTab('rulings');
          setMobileTab('rulings');
        }}
        theme={theme}
        onToggleTheme={toggleTheme}
      />

      {/* 同期エラーバナー（キャッシュで継続動作しつつ通知） */}
      {db.error && (
        <div className="flex items-center justify-between gap-2 bg-rose-600/90 px-4 py-1.5 text-xs font-medium text-white">
          <span className="truncate">
            最新同期エラー（キャッシュデータで表示中）: {db.error}
          </span>
          <button
            type="button"
            onClick={handleSync}
            className="shrink-0 rounded bg-white/20 px-2 py-0.5 font-bold hover:bg-white/30"
          >
            再試行
          </button>
        </div>
      )}

      {/* メインワークスペース：PCは2ペイン、スマホはタブ切替 */}
      <main className="mx-auto flex min-h-0 min-w-0 w-full max-w-[1800px] flex-1 overflow-hidden">
        {/* 左ペイン：カード検索＆カード一覧 */}
        <section
          className={`flex min-h-0 min-w-0 max-w-full flex-1 flex-col overflow-hidden border-slate-200 lg:flex lg:border-r dark:border-slate-800 ${
            mobileTab === 'search' ? 'flex' : 'hidden'
          }`}
        >
          <SearchPanel
            filter={filter}
            onChangeFilter={setFilter}
            onResetFilter={() => setFilter(createEmptyFilter())}
            masterOptions={db.masterOptions}
            totalCount={db.cards.length}
            filteredCount={filteredCards.length}
            viewMode={searchViewMode}
            onChangeViewMode={setSearchViewMode}
            gridDensity={gridDensity}
            onChangeGridDensity={setGridDensity}
          />
          <div className="min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain pb-32 lg:pb-6">
            <CardGrid
              cards={filteredCards}
              viewMode={searchViewMode}
              gridDensity={gridDensity}
              getCardCountInDeck={editor.getCardCountInDeck}
              getRulingCount={(card) =>
                getRulingCountForCard(rulebookDb.rulebook, card)
              }
              onAddCard={(card) => {
                const prevZone = editor.activeZone;
                const addedZone = editor.addCard(card);
                if (addedZone && addedZone !== prevZone) {
                  notify(`《${card.name}》を${card.belongingZoneLabel}へ追加しました`);
                }
              }}
              onRemoveOneCard={handleRemoveOneFromSearch}
              onSelectCard={(card, idx) =>
                setDetailState({ card, searchIndex: idx })
              }
            />
          </div>
        </section>

        {/* 右ペイン（PC常時表示 / スマホは該当タブ時表示）：デッキ・分析・マイデッキ */}
        <aside
          className={`flex min-h-0 min-w-0 max-w-full w-full flex-col overflow-hidden lg:flex lg:w-[440px] xl:w-[500px] 2xl:w-[540px] ${
            mobileTab !== 'search' ? 'flex' : 'hidden'
          }`}
        >
          {/* PC向け右ペイン切替タブ */}
          <div className="hidden grid-cols-4 border-b border-slate-200 bg-white p-1.5 text-xs font-bold lg:grid dark:border-slate-800 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setDesktopRightTab('deck')}
              className={`inline-flex items-center justify-center gap-1 rounded-lg py-1.5 transition ${
                desktopRightTab === 'deck'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
              }`}
            >
              <Layers className="h-3.5 w-3.5" />
              デッキ ({mainCount}/{expectedMain})
            </button>
            <button
              type="button"
              onClick={() => setDesktopRightTab('analytics')}
              className={`inline-flex items-center justify-center gap-1 rounded-lg py-1.5 transition ${
                desktopRightTab === 'analytics'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
              }`}
            >
              <BarChart3 className="h-3.5 w-3.5" />
              分析
            </button>
            <button
              type="button"
              onClick={() => setDesktopRightTab('rulings')}
              className={`inline-flex items-center justify-center gap-1 rounded-lg py-1.5 transition ${
                desktopRightTab === 'rulings'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
              }`}
            >
              <Scale className="h-3.5 w-3.5" />
              裁定・ルール
            </button>
            <button
              type="button"
              onClick={() => setDesktopRightTab('saved')}
              className={`inline-flex items-center justify-center gap-1 rounded-lg py-1.5 transition ${
                desktopRightTab === 'saved'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
              }`}
            >
              <FolderHeart className="h-3.5 w-3.5" />
              保存 ({editor.savedDecks.length})
            </button>
          </div>

          {/* デッキタブ */}
          <div
            className={`min-h-0 flex-1 flex-col pb-16 lg:pb-0 ${
              mobileTab === 'deck' ? 'flex' : 'hidden'
            } ${desktopRightTab === 'deck' ? 'lg:flex' : 'lg:hidden'}`}
          >
            <DeckPanel
              deck={editor.deck}
              cardMap={db.cardMap}
              activeZone={editor.activeZone}
              onChangeActiveZone={editor.setActiveZone}
              warnings={warnings}
              isDirty={editor.isDirty}
              canUndo={editor.canUndo}
              canRedo={editor.canRedo}
              onUndo={editor.undo}
              onRedo={editor.redo}
              onChangeDeckName={editor.setDeckName}
              onChangeCount={editor.changeCardCount}
              onRemoveCard={editor.removeCard}
              onToggleTrump={editor.toggleTrumpCard}
              onSetCustomImage={editor.setCustomImageUrl}
              onSortZone={editor.sortZoneCards}
              onClearZone={editor.clearZone}
              onSaveDeck={handleSaveDeck}
              onOpenExport={() => setExportDeckTarget(editor.deck)}
              onSelectCard={(card) =>
                setDetailState({ card, searchIndex: null })
              }
              getRulingCount={(card) =>
                getRulingCountForCard(rulebookDb.rulebook, card)
              }
            />
          </div>

          {/* 分析タブ */}
          <div
            className={`min-h-0 flex-1 flex-col pb-16 lg:pb-0 ${
              mobileTab === 'analytics' ? 'flex' : 'hidden'
            } ${desktopRightTab === 'analytics' ? 'lg:flex' : 'lg:hidden'}`}
          >
            <AnalyticsPanel deck={editor.deck} cardMap={db.cardMap} />
          </div>

          {/* 裁定・ルール検索タブ */}
          <div
            className={`min-h-0 flex-1 flex-col pb-16 lg:pb-0 ${
              mobileTab === 'rulings' ? 'flex' : 'hidden'
            } ${desktopRightTab === 'rulings' ? 'lg:flex' : 'lg:hidden'}`}
          >
            <RulingSearchPanel
              rulebook={rulebookDb.rulebook}
              loading={rulebookDb.loading}
              error={rulebookDb.error}
              onReload={rulebookDb.reload}
              deck={editor.deck}
              cardMap={db.cardMap}
              onSelectCard={(card) =>
                setDetailState({ card, searchIndex: null })
              }
              externalRequest={externalRulingReq}
            />
          </div>

          {/* マイデッキタブ */}
          <div
            className={`min-h-0 flex-1 flex-col pb-16 lg:pb-0 ${
              mobileTab === 'saved' ? 'flex' : 'hidden'
            } ${desktopRightTab === 'saved' ? 'lg:flex' : 'lg:hidden'}`}
          >
            <MyDecksPanel
              savedDecks={editor.savedDecks}
              currentDeckId={editor.deck.id}
              cardMap={db.cardMap}
              onLoadDeck={(id) => {
                if (editor.loadDeckById(id)) {
                  setDesktopRightTab('deck');
                  setMobileTab('deck');
                  notify('デッキを読み込みました');
                }
              }}
              onNewDeck={() => {
                editor.startNewDeck();
                setDesktopRightTab('deck');
                setMobileTab('deck');
                notify('新規デッキを作成しました');
              }}
              onDuplicateDeck={async (source) => {
                const copy = await editor.duplicateSavedDeck(source);
                notify(`「${copy.name}」を複製しました`);
              }}
              onRenameDeck={async (id, newName) => {
                await editor.renameSavedDeck(id, newName);
                notify(`デッキ名を「${newName}」へ変更しました`);
              }}
              onDeleteDeck={async (id) => {
                await editor.deleteSavedDeck(id);
                notify('デッキを削除しました');
              }}
              onExportDeck={(target) => setExportDeckTarget(target)}
              onOpenImport={() => setImportOpen(true)}
            />
          </div>
        </aside>
      </main>

      {/* スマホ下部ナビゲーション */}
      <MobileNav
        activeTab={mobileTab}
        onChangeTab={setMobileTab}
        activeZone={editor.activeZone}
        mainCount={mainCount}
        expectedMain={expectedMain}
        totalCount={totalCount}
        warningCount={warningOnlyCount}
        savedCount={editor.savedDecks.length}
      />

      {/* カード詳細モーダル */}
      <CardDetailModal
        card={detailState?.card ?? null}
        customImageUrl={detailCustomImageUrl}
        canPrev={
          detailState?.searchIndex !== null &&
          detailState !== null &&
          detailState.searchIndex > 0
        }
        canNext={
          detailState?.searchIndex !== null &&
          detailState !== null &&
          detailState.searchIndex < filteredCards.length - 1
        }
        onPrev={() => {
          if (detailState?.searchIndex !== null && detailState && detailState.searchIndex > 0) {
            const nextIdx = detailState.searchIndex - 1;
            setDetailState({ card: filteredCards[nextIdx], searchIndex: nextIdx });
          }
        }}
        onNext={() => {
          if (
            detailState?.searchIndex !== null &&
            detailState &&
            detailState.searchIndex < filteredCards.length - 1
          ) {
            const nextIdx = detailState.searchIndex + 1;
            setDetailState({ card: filteredCards[nextIdx], searchIndex: nextIdx });
          }
        }}
        onClose={() => setDetailState(null)}
        getCountInZone={getCountInZone}
        onAddToZone={(card, zone) => editor.addCard(card, zone, 1)}
        onRemoveFromZone={(zone, cardId) =>
          editor.changeCardCount(zone, cardId, -1)
        }
        isTrump={
          detailState !== null &&
          editor.deck.trumpCardId === detailState.card.id
        }
        onToggleTrump={editor.toggleTrumpCard}
        rulebook={rulebookDb.rulebook}
        onOpenRulingSearch={handleOpenRulingSearch}
      />

      {/* CSV出力・共有モーダル */}
      {exportDeckTarget && (
        <CsvExportModal
          deck={exportDeckTarget}
          cardMap={db.cardMap}
          warnings={validateDeck(exportDeckTarget, db.cardMap)}
          onClose={() => setExportDeckTarget(null)}
          onNotify={notify}
        />
      )}

      {/* CSVインポートモーダル */}
      {importOpen && (
        <CsvImportModal
          cardMap={db.cardMap}
          onImportConfirm={async (name, zones, trumpCardId) => {
            const imported = await editor.importDeckData(
              name,
              zones,
              trumpCardId,
              true,
            );
            setDesktopRightTab('deck');
            setMobileTab('deck');
            notify(`「${imported.name}」を取り込んで保存しました`);
          }}
          onClose={() => setImportOpen(false)}
        />
      )}

      {/* トースト通知 */}
      {toast && (
        <div className="pointer-events-none fixed top-16 left-1/2 z-50 -translate-x-1/2 rounded-full bg-slate-900/95 px-4 py-2 text-xs font-bold text-white shadow-xl ring-1 ring-white/15 dark:bg-indigo-600">
          {toast}
        </div>
      )}
    </div>
  );
}

export default App;
