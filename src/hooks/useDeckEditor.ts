import { useCallback, useEffect, useRef, useState } from 'react';
import {
  deleteDeckFromStorage,
  loadDeckDraft,
  loadSavedDecks,
  saveDeckDraft,
  saveDeckToStorage,
} from '../services/storage';
import type { Card, DeckData, DeckZoneKey } from '../types';

const MAX_UNDO_HISTORY = 40;

export function createNewEmptyDeck(name = '新規デッキ'): DeckData {
  const now = new Date().toISOString();
  const id =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `deck_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

  return {
    id,
    name,
    memo: '',
    zones: {
      deck: [],
      hyperSpatial: [],
      gr: [],
      external: [],
    },
    trumpCardId: null,
    createdAt: now,
    updatedAt: now,
  };
}

function cloneDeck(deck: DeckData): DeckData {
  return {
    ...deck,
    zones: {
      deck: deck.zones.deck.map((e) => ({ ...e })),
      hyperSpatial: deck.zones.hyperSpatial.map((e) => ({ ...e })),
      gr: deck.zones.gr.map((e) => ({ ...e })),
      external: deck.zones.external.map((e) => ({ ...e })),
    },
  };
}

export type DeckSortMode = 'cost' | 'civ' | 'type' | 'name';

/**
 * デッキ編集・Undo/Redo・端末永続化・マイデッキ管理を統括するフック
 */
export function useDeckEditor(cardMap: Map<string, Card>) {
  const [deck, setDeck] = useState<DeckData>(() => createNewEmptyDeck());
  const [savedDecks, setSavedDecks] = useState<DeckData[]>([]);
  const [activeZone, setActiveZone] = useState<DeckZoneKey>('deck');
  const [past, setPast] = useState<DeckData[]>([]);
  const [future, setFuture] = useState<DeckData[]>([]);
  const [isDirty, setIsDirty] = useState<boolean>(false);
  const [initialized, setInitialized] = useState<boolean>(false);

  const draftTimerRef = useRef<number | null>(null);

  // 起動時に端末の保存済みデッキと下書きを復元
  useEffect(() => {
    let mounted = true;
    (async () => {
      const [decks, draft] = await Promise.all([
        loadSavedDecks(),
        loadDeckDraft(),
      ]);
      if (!mounted) return;
      setSavedDecks(decks);
      if (draft) {
        setDeck(draft);
        const matchingSaved = decks.find((d) => d.id === draft.id);
        setIsDirty(
          !matchingSaved ||
            JSON.stringify(matchingSaved.zones) !== JSON.stringify(draft.zones) ||
            matchingSaved.name !== draft.name ||
            matchingSaved.trumpCardId !== draft.trumpCardId,
        );
      } else if (decks.length > 0) {
        setDeck(cloneDeck(decks[0]));
        setIsDirty(false);
      }
      setInitialized(true);
    })();
    return () => {
      mounted = false;
    };
  }, []);

  // オートセーブ（下書きをIndexedDBへ遅延保存）
  useEffect(() => {
    if (!initialized) return;
    if (draftTimerRef.current !== null) {
      window.clearTimeout(draftTimerRef.current);
    }
    draftTimerRef.current = window.setTimeout(() => {
      void saveDeckDraft(deck);
    }, 250);
    return () => {
      if (draftTimerRef.current !== null) {
        window.clearTimeout(draftTimerRef.current);
      }
    };
  }, [deck, initialized]);

  /** Undo履歴を積みつつデッキ状態を更新する */
  const mutateDeck = useCallback(
    (updater: (prev: DeckData) => DeckData, recordHistory = true) => {
      setDeck((prev) => {
        const next = updater(cloneDeck(prev));
        next.updatedAt = new Date().toISOString();
        if (recordHistory) {
          setPast((p) => [...p.slice(-(MAX_UNDO_HISTORY - 1)), prev]);
          setFuture([]);
        }
        return next;
      });
      setIsDirty(true);
    },
    [],
  );

  /**
   * カードを必ず自身の所属ゾーン（メイン／超次元／GR／外部）へ追加する。
   * 異なるゾーンが明示指定された場合は不正配置を防ぐため追加しない。
   */
  const addCard = useCallback(
    (card: Card, explicitZone?: DeckZoneKey, delta = 1): DeckZoneKey | null => {
      const targetZone = card.belongingZone;
      if (explicitZone && explicitZone !== targetZone) {
        return null;
      }

      mutateDeck((next) => {
        const list = next.zones[targetZone];
        const existing = list.find((e) => e.cardId === card.id);
        if (existing) {
          existing.count = Math.max(1, existing.count + delta);
        } else {
          list.push({ cardId: card.id, count: Math.max(1, delta) });
        }
        return next;
      });

      if (targetZone !== activeZone) {
        setActiveZone(targetZone);
      }
      return targetZone;
    },
    [activeZone, mutateDeck],
  );

  /** 特定ゾーンのカード枚数を増減（0以下で削除） */
  const changeCardCount = useCallback(
    (zone: DeckZoneKey, cardId: string, delta: number) => {
      mutateDeck((next) => {
        const list = next.zones[zone];
        const idx = list.findIndex((e) => e.cardId === cardId);
        if (idx === -1) return next;
        const newCount = list[idx].count + delta;
        if (newCount <= 0) {
          list.splice(idx, 1);
          // デッキ全体から消えた場合は切り札指定も解除
          const stillExists = Object.values(next.zones).some((arr) =>
            arr.some((e) => e.cardId === cardId),
          );
          if (!stillExists && next.trumpCardId === cardId) {
            next.trumpCardId = null;
          }
        } else {
          list[idx].count = newCount;
        }
        return next;
      });
    },
    [mutateDeck],
  );

  /** 特定ゾーンからカード枠を削除 */
  const removeCard = useCallback(
    (zone: DeckZoneKey, cardId: string) => {
      mutateDeck((next) => {
        next.zones[zone] = next.zones[zone].filter((e) => e.cardId !== cardId);
        const stillExists = Object.values(next.zones).some((arr) =>
          arr.some((e) => e.cardId === cardId),
        );
        if (!stillExists && next.trumpCardId === cardId) {
          next.trumpCardId = null;
        }
        return next;
      });
    },
    [mutateDeck],
  );

  /** 切り札（★）のトグル設定 */
  const toggleTrumpCard = useCallback(
    (cardId: string) => {
      mutateDeck((next) => {
        next.trumpCardId = next.trumpCardId === cardId ? null : cardId;
        return next;
      });
    },
    [mutateDeck],
  );

  /** カード個別の別イラスト画像URLを設定 */
  const setCustomImageUrl = useCallback(
    (zone: DeckZoneKey, cardId: string, url: string) => {
      mutateDeck((next) => {
        const entry = next.zones[zone].find((e) => e.cardId === cardId);
        if (entry) {
          const trimmed = url.trim();
          if (trimmed) {
            entry.customImageUrl = trimmed;
          } else {
            delete entry.customImageUrl;
          }
        }
        return next;
      });
    },
    [mutateDeck],
  );

  /** デッキ名変更 */
  const setDeckName = useCallback(
    (name: string) => {
      mutateDeck((next) => {
        next.name = name;
        return next;
      }, false);
    },
    [mutateDeck],
  );

  /** ゾーン内カードの並び替え */
  const sortZoneCards = useCallback(
    (zone: DeckZoneKey, mode: DeckSortMode) => {
      mutateDeck((next) => {
        const civRank = (c: Card | undefined): number => {
          if (!c) return 99;
          if (c.isMulticolor) return 6;
          const order = ['光', '水', '闇', '火', '自然', 'ゼロ'];
          const idx = order.indexOf(c.civilizations[0] ?? 'ゼロ');
          return idx === -1 ? 99 : idx;
        };

        next.zones[zone].sort((a, b) => {
          const ca = cardMap.get(a.cardId);
          const cb = cardMap.get(b.cardId);
          if (mode === 'cost') {
            const ac = ca?.primaryCost ?? 999;
            const bc = cb?.primaryCost ?? 999;
            if (ac !== bc) return ac - bc;
            return (ca?.name ?? '').localeCompare(cb?.name ?? '', 'ja');
          }
          if (mode === 'civ') {
            const ar = civRank(ca);
            const br = civRank(cb);
            if (ar !== br) return ar - br;
            const ac = ca?.primaryCost ?? 999;
            const bc = cb?.primaryCost ?? 999;
            return ac - bc;
          }
          if (mode === 'type') {
            const cmp = (ca?.cardType ?? '').localeCompare(
              cb?.cardType ?? '',
              'ja',
            );
            if (cmp !== 0) return cmp;
            return (ca?.primaryCost ?? 999) - (cb?.primaryCost ?? 999);
          }
          return (ca?.yomi || ca?.name || '').localeCompare(
            cb?.yomi || cb?.name || '',
            'ja',
          );
        });
        return next;
      });
    },
    [cardMap, mutateDeck],
  );

  /** 現在ゾーンまたは全ゾーンをクリア */
  const clearZone = useCallback(
    (zone?: DeckZoneKey) => {
      mutateDeck((next) => {
        if (zone) {
          next.zones[zone] = [];
        } else {
          next.zones = { deck: [], hyperSpatial: [], gr: [], external: [] };
          next.trumpCardId = null;
        }
        return next;
      });
    },
    [mutateDeck],
  );

  /** Undo / Redo */
  const undo = useCallback(() => {
    setPast((prevPast) => {
      if (prevPast.length === 0) return prevPast;
      const previous = prevPast[prevPast.length - 1];
      setDeck((current) => {
        setFuture((f) => [current, ...f.slice(0, MAX_UNDO_HISTORY - 1)]);
        return previous;
      });
      setIsDirty(true);
      return prevPast.slice(0, -1);
    });
  }, []);

  const redo = useCallback(() => {
    setFuture((prevFuture) => {
      if (prevFuture.length === 0) return prevFuture;
      const next = prevFuture[0];
      setDeck((current) => {
        setPast((p) => [...p.slice(-(MAX_UNDO_HISTORY - 1)), current]);
        return next;
      });
      setIsDirty(true);
      return prevFuture.slice(1);
    });
  }, []);

  /** 端末（IndexedDB）へ現在のデッキを保存 */
  const saveCurrentDeck = useCallback(
    async (asCopy = false, overrideName?: string) => {
      const now = new Date().toISOString();
      let target: DeckData;

      if (asCopy) {
        const fresh = createNewEmptyDeck(
          overrideName?.trim() || `${deck.name || '新規デッキ'}（コピー）`,
        );
        target = {
          ...cloneDeck(deck),
          id: fresh.id,
          name: fresh.name,
          createdAt: now,
          updatedAt: now,
        };
      } else {
        target = {
          ...cloneDeck(deck),
          name: (overrideName ?? deck.name).trim() || '新規デッキ',
          updatedAt: now,
        };
      }

      await saveDeckToStorage(target);
      setDeck(target);
      setIsDirty(false);
      const updatedList = await loadSavedDecks();
      setSavedDecks(updatedList);
      return target;
    },
    [deck],
  );

  /** 保存済みデッキを読み込んで編集開始 */
  const loadDeckById = useCallback(
    (deckId: string) => {
      const found = savedDecks.find((d) => d.id === deckId);
      if (!found) return false;
      setDeck(cloneDeck(found));
      setPast([]);
      setFuture([]);
      setIsDirty(false);
      return true;
    },
    [savedDecks],
  );

  /** 新規空デッキの作成 */
  const startNewDeck = useCallback(() => {
    const fresh = createNewEmptyDeck();
    setDeck(fresh);
    setPast([]);
    setFuture([]);
    setActiveZone('deck');
    setIsDirty(false);
  }, []);

  /** 保存済みデッキを複製 */
  const duplicateSavedDeck = useCallback(async (source: DeckData) => {
    const now = new Date().toISOString();
    const fresh = createNewEmptyDeck(`${source.name}（コピー）`);
    const copy: DeckData = {
      ...cloneDeck(source),
      id: fresh.id,
      name: fresh.name,
      createdAt: now,
      updatedAt: now,
    };
    await saveDeckToStorage(copy);
    const updatedList = await loadSavedDecks();
    setSavedDecks(updatedList);
    return copy;
  }, []);

  /** 保存済みデッキを削除 */
  const deleteSavedDeck = useCallback(async (deckId: string) => {
    await deleteDeckFromStorage(deckId);
    const updatedList = await loadSavedDecks();
    setSavedDecks(updatedList);
  }, []);

  /** 保存済みデッキの名前を変更 */
  const renameSavedDeck = useCallback(
    async (deckId: string, newName: string) => {
      const target = savedDecks.find((d) => d.id === deckId);
      if (!target) return;
      const updated: DeckData = {
        ...cloneDeck(target),
        name: newName.trim() || target.name,
        updatedAt: new Date().toISOString(),
      };
      await saveDeckToStorage(updated);
      if (deck.id === deckId) {
        setDeck((prev) => ({ ...prev, name: updated.name }));
      }
      const updatedList = await loadSavedDecks();
      setSavedDecks(updatedList);
    },
    [deck.id, savedDecks],
  );

  /** CSVインポート結果から新規デッキとして読み込み＆即保存 */
  const importDeckData = useCallback(
    async (
      name: string,
      zones: DeckData['zones'],
      trumpCardId: string | null,
      autoSave = true,
    ) => {
      const fresh = createNewEmptyDeck(name.trim() || 'インポートデッキ');
      fresh.zones = {
        deck: zones.deck.map((e) => ({ ...e })),
        hyperSpatial: zones.hyperSpatial.map((e) => ({ ...e })),
        gr: zones.gr.map((e) => ({ ...e })),
        external: zones.external.map((e) => ({ ...e })),
      };
      fresh.trumpCardId = trumpCardId;

      setDeck(fresh);
      setPast([]);
      setFuture([]);
      setActiveZone('deck');

      if (autoSave) {
        await saveDeckToStorage(fresh);
        const updatedList = await loadSavedDecks();
        setSavedDecks(updatedList);
        setIsDirty(false);
      } else {
        setIsDirty(true);
      }
      return fresh;
    },
    [],
  );

  /** 指定カードが現在デッキに合計何枚入っているか（検索カード上のバッジ表示用） */
  const getCardCountInDeck = useCallback(
    (cardId: string): number => {
      let total = 0;
      for (const z of Object.values(deck.zones)) {
        for (const e of z) {
          if (e.cardId === cardId) total += e.count;
        }
      }
      return total;
    },
    [deck.zones],
  );

  return {
    deck,
    savedDecks,
    activeZone,
    setActiveZone,
    isDirty,
    canUndo: past.length > 0,
    canRedo: future.length > 0,
    addCard,
    changeCardCount,
    removeCard,
    toggleTrumpCard,
    setCustomImageUrl,
    setDeckName,
    sortZoneCards,
    clearZone,
    undo,
    redo,
    saveCurrentDeck,
    loadDeckById,
    startNewDeck,
    duplicateSavedDeck,
    deleteSavedDeck,
    renameSavedDeck,
    importDeckData,
    getCardCountInDeck,
  };
}
