import { useCallback, useEffect, useMemo, useState } from 'react';
import { SPREADSHEET_CONFIG } from '../config/appConfig';
import { fetchLatestSpreadsheetData } from '../services/sheetSync';
import {
  loadCachedSheetData,
  saveCachedSheetData,
} from '../services/storage';
import type { Card, CardDbSyncMeta, MasterOptions } from '../types';
import { buildMasterOptions, parseAllCardsCsv } from '../utils/cardParser';

export interface CardDatabaseState {
  cards: Card[];
  cardMap: Map<string, Card>;
  masterOptions: MasterOptions;
  syncMeta: CardDbSyncMeta | null;
  loading: boolean;
  syncing: boolean;
  error: string | null;
  syncFromSpreadsheet: (silent?: boolean) => Promise<boolean>;
}

const EMPTY_OPTIONS: MasterOptions = {
  civilizations: [],
  cardTypes: [],
  rarities: [],
  hallOfFames: [],
  keywords: [],
  races: [],
  setNames: [],
};

/**
 * カードデータベースのキャッシュ読み込み・Googleスプレッドシート同期を管理するフック
 */
export function useCardDatabase(): CardDatabaseState {
  const [cards, setCards] = useState<Card[]>([]);
  const [masterOptions, setMasterOptions] =
    useState<MasterOptions>(EMPTY_OPTIONS);
  const [syncMeta, setSyncMeta] = useState<CardDbSyncMeta | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [syncing, setSyncing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const cardMap = useMemo(() => {
    const map = new Map<string, Card>();
    for (const c of cards) {
      map.set(c.id, c);
    }
    return map;
  }, [cards]);

  const applyCsvPayload = useCallback(
    (
      cardsCsv: string,
      masterCsv: string | null,
      syncedAt: string,
      source: 'spreadsheet' | 'cache',
    ) => {
      const parsed = parseAllCardsCsv(cardsCsv);
      const options = buildMasterOptions(parsed.cards, masterCsv);
      setCards(parsed.cards);
      setMasterOptions(options);
      setSyncMeta({
        syncedAt,
        totalCards: parsed.cards.length,
        headers: parsed.headers,
        extraHeaders: parsed.extraHeaders,
        source,
      });
    },
    [],
  );

  const syncFromSpreadsheet = useCallback(
    async (silent = false): Promise<boolean> => {
      setSyncing(true);
      if (!silent) {
        setError(null);
      }
      try {
        const payload = await fetchLatestSpreadsheetData();
        applyCsvPayload(
          payload.cardsCsv,
          payload.masterCsv,
          payload.syncedAt,
          'spreadsheet',
        );
        await saveCachedSheetData(
          payload.cardsCsv,
          payload.masterCsv,
          payload.syncedAt,
        );
        setError(null);
        return true;
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : 'スプレッドシートの読み込みに失敗しました。';
        if (!silent) {
          setError(message);
        }
        return false;
      } finally {
        setSyncing(false);
        setLoading(false);
      }
    },
    [applyCsvPayload],
  );

  useEffect(() => {
    let active = true;

    (async () => {
      // 1. まず IndexedDB キャッシュから高速起動
      const cached = await loadCachedSheetData();
      if (!active) return;

      if (cached && cached.cardsCsv) {
        try {
          applyCsvPayload(
            cached.cardsCsv,
            cached.masterCsv,
            cached.syncedAt,
            'cache',
          );
          setLoading(false);

          // 旧スキーマキャッシュ（第2面_画像URL列がまだ無いキャッシュ）または有効期限切れ時は自動で最新同期
          const hasMultiFaceSchema =
            cached.cardsCsv.slice(0, 1000).includes('第2面_画像URL');
          const elapsed = Date.now() - new Date(cached.syncedAt).getTime();
          if (!hasMultiFaceSchema || elapsed > SPREADSHEET_CONFIG.autoSyncIntervalMs) {
            void syncFromSpreadsheet(true);
          }
          return;
        } catch {
          // キャッシュ破損時はスプレッドシートから再取得
        }
      }

      // 2. 初回起動時はスプレッドシートから直接取得
      await syncFromSpreadsheet(false);
    })();

    return () => {
      active = false;
    };
  }, [applyCsvPayload, syncFromSpreadsheet]);

  return {
    cards,
    cardMap,
    masterOptions,
    syncMeta,
    loading,
    syncing,
    error,
    syncFromSpreadsheet,
  };
}
