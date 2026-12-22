import { SPREADSHEET_CONFIG } from '../config/appConfig';

/**
 * Google スプレッドシートの公開シートを GViz CSV エンドポイント経由で直接取得する URL を生成する。
 * （/export?format=csv はリダイレクトによりブラウザCORSで弾かれる場合があるため、gviz/tq を採用）
 */
export function buildSheetCsvUrl(
  spreadsheetId: string,
  sheetName: string,
): string {
  const encodedSheet = encodeURIComponent(sheetName);
  const cacheBust = Date.now();
  return `https://docs.google.com/spreadsheets/d/${spreadsheetId}/gviz/tq?tqx=out:csv&sheet=${encodedSheet}&_=${cacheBust}`;
}

async function fetchSheetCsv(sheetName: string): Promise<string> {
  const url = buildSheetCsvUrl(SPREADSHEET_CONFIG.spreadsheetId, sheetName);
  const response = await fetch(url, {
    method: 'GET',
    mode: 'cors',
    cache: 'no-store',
  });

  if (!response.ok) {
    throw new Error(
      `スプレッドシート「${sheetName}」の取得に失敗しました（HTTP ${response.status}）。シートが「リンクを知っている全員が閲覧可」になっているか確認してください。`,
    );
  }

  const text = await response.text();
  if (!text || text.trim().startsWith('<!DOCTYPE html') || text.trim().startsWith('<html')) {
    throw new Error(
      `スプレッドシート「${sheetName}」が公開状態になっていない可能性があります。共有設定をご確認ください。`,
    );
  }
  return text;
}

export interface SheetSyncPayload {
  cardsCsv: string;
  masterCsv: string | null;
  syncedAt: string;
}

/**
 * 「全カードリスト」と「マスタリスト」を並列取得する
 * （マスタリストは取得失敗しても全カードリストから自動生成可能なためフォールバックする）
 */
export async function fetchLatestSpreadsheetData(): Promise<SheetSyncPayload> {
  const [cardsCsv, masterResult] = await Promise.all([
    fetchSheetCsv(SPREADSHEET_CONFIG.cardsSheetName),
    fetchSheetCsv(SPREADSHEET_CONFIG.masterSheetName).catch(() => null),
  ]);

  return {
    cardsCsv,
    masterCsv: masterResult,
    syncedAt: new Date().toISOString(),
  };
}
