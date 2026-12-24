import type { CivilizationKey } from '../types';

const VALID_CIVS: ReadonlySet<string> = new Set([
  '光',
  '水',
  '闇',
  '火',
  '自然',
  'ゼロ',
]);

/**
 * カタカナをひらがなへ変換する（検索時の表記ゆれ吸収用）
 */
export function katakanaToHiragana(str: string): string {
  return str.replace(/[\u30a1-\u30f6]/g, (ch) =>
    String.fromCharCode(ch.charCodeAt(0) - 0x60),
  );
}

/**
 * 検索用テキスト正規化（NFKC正規化・小文字化・カタカナ→ひらがな統一・連続空白整理）
 */
export function normalizeSearchText(str: string): string {
  if (!str) return '';
  return katakanaToHiragana(str.normalize('NFKC').toLowerCase())
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * 記号・中黒・イコール・空白を除去したコンパクト検索文字列
 * （例: 「ヨビニオン・マルル」⇔「よびにおんまるる」、「PP-「P」」⇔「ppp」）
 */
export function normalizeCompactText(str: string): string {
  if (!str) return '';
  return normalizeSearchText(str).replace(
    /[\s・･\-ー―＝=「」『』()（）\[\]【】《》<>!?！？.,、。:：/／~～'’"”]/g,
    '',
  );
}

/**
 * 識別コードを正規化する（先頭の 'c' が付いている場合は4桁16進に揃える）
 */
export function normalizeCardCode(raw: string): string {
  const trimmed = raw.trim().toLowerCase();
  if (/^c[0-9a-f]{4}$/.test(trimmed)) {
    return trimmed.slice(1);
  }
  return trimmed;
}

/**
 * 文明文字列（例: "水/闇/自然"）を基本文明配列へ分解する
 */
export function parseCivilizations(raw: string): CivilizationKey[] {
  if (!raw) return [];
  const parts = raw
    .split('/')
    .map((s) => s.trim())
    .filter((s): s is CivilizationKey => VALID_CIVS.has(s));
  return Array.from(new Set(parts));
}

/**
 * コスト文字列（例: "6", "4 / 7", "2 / 666"）から全コスト数値を抽出する
 */
export function parseCostValues(raw: string): {
  costs: number[];
  primaryCost: number | null;
} {
  if (!raw) return { costs: [], primaryCost: null };
  const normalized = raw.normalize('NFKC').trim();
  const parts = normalized.split('/').map((s) => s.trim());
  const costs: number[] = [];

  for (const part of parts) {
    const match = part.match(/^-?\d+/);
    if (match) {
      const n = Number.parseInt(match[0], 10);
      if (!Number.isNaN(n)) {
        costs.push(n);
      }
    }
  }

  return {
    costs,
    primaryCost: costs.length > 0 ? costs[0] : null,
  };
}

/**
 * パワー文字列（例: "9,000", "∞", "-5,000", "666,666"）を数値化する
 */
export function parsePowerValue(raw: string): number | null {
  if (!raw) return null;
  const normalized = raw.normalize('NFKC').trim();
  if (!normalized) return null;
  if (normalized.includes('∞')) return Number.POSITIVE_INFINITY;

  // カンマ・末尾プラスを除去して数値化（複数面で / 区切りの場合は先頭または最大を数値化）
  const firstPart = normalized.split('/')[0].trim().replace(/,/g, '').replace(/\+$/, '');
  if (/^-?\d+$/.test(firstPart)) {
    return Number.parseInt(firstPart, 10);
  }
  return null;
}

/**
 * パワー文字列を表示用にカンマ整形する（例: "12000" -> "12,000", "9,000" -> "9,000", "∞" -> "∞"）
 */
export function formatPowerDisplay(raw: string): string {
  const trimmed = raw.normalize('NFKC').trim();
  if (!trimmed) return '';
  if (trimmed.includes('∞')) return '∞';

  const hasPlus = trimmed.endsWith('+');
  const numericOnly = trimmed.replace(/,/g, '').replace(/\+$/, '');
  if (/^-?\d+$/.test(numericOnly)) {
    const formatted = Number.parseInt(numericOnly, 10).toLocaleString('en-US');
    return hasPlus ? `${formatted}+` : formatted;
  }
  return trimmed;
}

/**
 * スラッシュ区切り文字列を配列へ分割する（種族・検索用キーワード用）
 */
export function splitSlashList(raw: string): string[] {
  if (!raw) return [];
  return raw
    .split('/')
    .map((s) => s.trim())
    .filter(Boolean);
}
