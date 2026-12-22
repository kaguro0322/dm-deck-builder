import { DECK_ZONES } from '../config/appConfig';
import type { Card, DeckData, DeckZoneKey } from '../types';
import {
  decodeCsvArrayBuffer,
  parseCsvText,
  stringifyCsvRows,
} from './csv';
import { normalizeCardCode } from './normalize';

const HEADER_COL0_CANDIDATES = new Set(['ゾーン', '所属ゾーン', 'zone']);
const HEADER_COL1_CANDIDATES = new Set([
  '識別コード',
  'カードid',
  'カードコード',
  'id',
  'cardid',
  'card_id',
]);
const HEADER_IMAGE_CANDIDATES = new Set([
  '画像url',
  '画像',
  'imageurl',
  'image_url',
  'image',
  'img',
  'imgurl',
  'img_url',
  'url',
]);
const HEADER_TRUMP_CANDIDATES = new Set([
  '切り札',
  'きりふだ',
  'trump',
  'istrump',
  'is_trump',
  'trumpcard',
  'trump_card',
]);
const TRUMP_TRUTHY_VALUES = new Set([
  '1',
  'true',
  'yes',
  'y',
  '○',
  '〇',
  '★',
  '☆',
  '切り札',
  'きりふだ',
  'trump',
]);

/**
 * 対戦シミュレーター（deckParser.ts）と完全互換のゾーン文字列正規化
 */
export function normalizeDeckZoneName(raw: string): DeckZoneKey | null {
  const z = raw.trim();
  if (
    z === '' ||
    z === 'メインデッキ' ||
    z === 'メイン' ||
    z.toLowerCase() === 'deck'
  ) {
    return 'deck';
  }
  if (
    z === '超次元ゾーン' ||
    z === '超次元' ||
    z.toLowerCase() === 'hyperspatial'
  ) {
    return 'hyperSpatial';
  }
  if (z === 'GRゾーン' || z === '超GR' || z === 'GR' || z.toLowerCase() === 'gr') {
    return 'gr';
  }
  if (
    z === '外部ゾーン' ||
    z === '初期配置' ||
    z === '外部' ||
    z.toLowerCase() === 'external'
  ) {
    return 'external';
  }
  return null;
}

/**
 * デッキを対戦シミュレーター完全互換の5列CSV文字列（UTF-8 BOM付き・1枚1行）へ変換する
 * 列構成: ゾーン,識別コード,カード名,画像URL,切り札
 */
export function exportDeckToCsv(
  deck: DeckData,
  cardMap: Map<string, Card>,
  options: { withBom?: boolean } = { withBom: true },
): string {
  const rows: string[][] = [
    ['ゾーン', '識別コード', 'カード名', '画像URL', '切り札'],
  ];

  for (const zoneConfig of DECK_ZONES) {
    const entries = deck.zones[zoneConfig.key];
    for (const entry of entries) {
      const card = cardMap.get(entry.cardId);
      const name = card?.name ?? '';
      const imageUrl = entry.customImageUrl?.trim() || card?.imageUrl || '';
      const isTrump = deck.trumpCardId === entry.cardId ? '1' : '';

      for (let n = 0; n < entry.count; n++) {
        rows.push([zoneConfig.label, entry.cardId, name, imageUrl, isTrump]);
      }
    }
  }

  return stringifyCsvRows(rows, { withBom: options.withBom ?? true });
}

/**
 * ファイル名として安全なデッキCSVファイル名を生成する
 */
export function buildCsvFilename(deckName: string): string {
  const base = (deckName || '新規デッキ')
    .trim()
    .replace(/[\\/:*?"<>|]/g, '_')
    .slice(0, 60);
  return `${base || 'deck'}.csv`;
}

/**
 * ブラウザでCSVファイルをダウンロードする
 */
export function downloadDeckCsv(
  deck: DeckData,
  cardMap: Map<string, Card>,
): string {
  const csv = exportDeckToCsv(deck, cardMap, { withBom: true });
  const filename = buildCsvFilename(deck.name);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  return filename;
}

/**
 * スマホ等で OS ネイティブ共有シート（Web Share API）を使ってCSVを共有する
 */
export async function shareDeckCsv(
  deck: DeckData,
  cardMap: Map<string, Card>,
): Promise<'shared-file' | 'shared-text' | 'unsupported'> {
  if (typeof navigator === 'undefined' || !navigator.share) {
    return 'unsupported';
  }

  const csv = exportDeckToCsv(deck, cardMap, { withBom: true });
  const filename = buildCsvFilename(deck.name);

  try {
    const file = new File([csv], filename, { type: 'text/csv' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({
        title: deck.name || 'DMデッキCSV',
        files: [file],
      });
      return 'shared-file';
    }
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }
    // ファイル共有非対応ブラウザではテキスト共有へフォールバック
  }

  await navigator.share({
    title: deck.name || 'DMデッキCSV',
    text: csv.replace(/^\uFEFF/, ''),
  });
  return 'shared-text';
}

export interface DeckCsvImportResult {
  ok: boolean;
  zones: Record<DeckZoneKey, { cardId: string; count: number; customImageUrl?: string }[]>;
  trumpCardId: string | null;
  importedCount: number;
  skippedErrors: string[];
}

function isSafeHttpUrl(raw: string | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (/^https?:\/\/\S+$/i.test(trimmed)) {
    return trimmed;
  }
  return null;
}

/**
 * CSVテキスト（2〜5列、c有無、ゾーン別名、ヘッダー有無すべて対応）をデッキデータへ復元する
 */
export function parseDeckCsvText(
  csvText: string,
  cardMap: Map<string, Card>,
): DeckCsvImportResult {
  const rows = parseCsvText(csvText);
  const zones: DeckCsvImportResult['zones'] = {
    deck: [],
    hyperSpatial: [],
    gr: [],
    external: [],
  };
  const skippedErrors: string[] = [];

  // ゾーンごとの集約マップ（出現順を保持）
  const entryLookup: Record<
    DeckZoneKey,
    Map<string, { cardId: string; count: number; customImageUrl?: string }>
  > = {
    deck: new Map(),
    hyperSpatial: new Map(),
    gr: new Map(),
    external: new Map(),
  };

  let firstNonEmptyHandled = false;
  let explicitImageCol: number | null = null;
  let explicitTrumpCol: number | null = null;
  let trumpCardId: string | null = null;
  let importedCount = 0;

  for (let i = 0; i < rows.length; i++) {
    const lineNum = i + 1;
    const row = rows[i];
    const col0 = (row[0] ?? '').trim();
    const col1 = (row[1] ?? '').trim();

    if (col0 === '' && col1 === '') continue;

    if (!firstNonEmptyHandled) {
      firstNonEmptyHandled = true;
      const c0 = col0.toLowerCase();
      const c1 = col1.toLowerCase();
      if (HEADER_COL0_CANDIDATES.has(c0) || HEADER_COL1_CANDIDATES.has(c1)) {
        for (let idx = 2; idx < row.length; idx++) {
          const norm = (row[idx] ?? '').trim().toLowerCase().replace(/\s+/g, '');
          if (HEADER_IMAGE_CANDIDATES.has(norm) && explicitImageCol === null) {
            explicitImageCol = idx;
          }
          if (HEADER_TRUMP_CANDIDATES.has(norm) && explicitTrumpCol === null) {
            explicitTrumpCol = idx;
          }
        }
        continue;
      }
    }

    const zoneKey = normalizeDeckZoneName(col0);
    if (!zoneKey) {
      skippedErrors.push(`${lineNum}行目: 不明なゾーン「${col0}」をスキップしました`);
      continue;
    }

    if (!col1) {
      skippedErrors.push(`${lineNum}行目: 識別コードが空欄のためスキップしました`);
      continue;
    }

    const normalizedCode = normalizeCardCode(col1);
    const card = cardMap.get(normalizedCode);
    if (!card) {
      skippedErrors.push(
        `${lineNum}行目: 識別コード「${col1}」がカードリストに見つかりません`,
      );
      continue;
    }

    // カスタム画像URL抽出（マスター画像URLと異なる場合のみ個別設定として保持）
    let rowImage: string | null = null;
    if (explicitImageCol !== null) {
      rowImage = isSafeHttpUrl(row[explicitImageCol]);
    } else {
      rowImage = isSafeHttpUrl(row[3]) ?? isSafeHttpUrl(row[2]);
    }
    const customImageUrl =
      rowImage && rowImage !== card.imageUrl ? rowImage : undefined;

    // 切り札判定
    const rawTrump =
      explicitTrumpCol !== null
        ? (row[explicitTrumpCol] ?? '').trim()
        : (row[4] ?? '').trim();
    if (
      !trumpCardId &&
      rawTrump &&
      TRUMP_TRUTHY_VALUES.has(rawTrump.toLowerCase())
    ) {
      trumpCardId = card.id;
    }

    // カード本来の所属ゾーンへ自動補正（不正ゾーンへの混入を防止）
    const targetZone = card.belongingZone;
    if (zoneKey !== targetZone) {
      skippedErrors.push(
        `${lineNum}行目: 《${card.name}》を本来の所属ゾーン「${card.belongingZoneLabel}」へ補正して読み込みました`,
      );
    }

    const map = entryLookup[targetZone];
    const existing = map.get(card.id);
    if (existing) {
      existing.count += 1;
      if (customImageUrl && !existing.customImageUrl) {
        existing.customImageUrl = customImageUrl;
      }
    } else {
      const entry = {
        cardId: card.id,
        count: 1,
        ...(customImageUrl ? { customImageUrl } : {}),
      };
      map.set(card.id, entry);
      zones[targetZone].push(entry);
    }
    importedCount += 1;
  }

  return {
    ok: importedCount > 0,
    zones,
    trumpCardId,
    importedCount,
    skippedErrors,
  };
}

/**
 * Fileオブジェクト（UTF-8 / Shift-JIS 両対応）からデッキCSVを読み込む
 */
export async function parseDeckCsvFile(
  file: File,
  cardMap: Map<string, Card>,
): Promise<DeckCsvImportResult & { suggestedName: string }> {
  const buffer = await file.arrayBuffer();
  const { text } = decodeCsvArrayBuffer(buffer);
  const result = parseDeckCsvText(text, cardMap);
  const suggestedName = file.name.replace(/\.csv$/i, '').trim() || 'インポートデッキ';
  return { ...result, suggestedName };
}
