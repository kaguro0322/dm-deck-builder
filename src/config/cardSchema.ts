import type { CardSortKey } from '../types';

/**
 * スプレッドシート「全カードリスト」のヘッダー名ベース・マッピング定義。
 * 列の順番が変わったり、新しい列が途中に追加されても壊れない設計とする。
 *
 * 将来新しい列をアプリ標準機能へ昇格させたい場合は、ここへキーとヘッダー候補を追加するだけで拡張可能。
 */
export const CARD_COLUMN_ALIASES = {
  name: ['カード名'],
  cardType: ['カード種別'],
  civilization: ['文明'],
  cost: ['コスト'],
  race: ['種族'],
  power: ['パワー'],
  effect: ['カード効果'],
  keywords: ['検索用キーワード効果'],
  setName: ['収録弾'],
  rarity: ['レアリティ'],
  hallOfFame: ['殿堂区分'],
  id: ['識別コード'],
  imageUrl: ['画像URL', '画像url', '画像'],
  yomi: ['よみ', '読み'],
  /** 将来スプレッドシートへ追加されうる拡張列（シミュレーター互換） */
  belongingZone: ['所属ゾーン'],
} as const;

/**
 * 既知の標準列として扱うヘッダー名の集合（これ以外の列はすべて card.extraFields へ自動格納）
 */
export const KNOWN_STANDARD_HEADERS: ReadonlySet<string> = new Set(
  Object.values(CARD_COLUMN_ALIASES).flat(),
);

/**
 * マスタリストシートの列ヘッダー対応
 */
export const MASTER_SHEET_HEADERS = {
  civilizations: '文明リスト',
  cardTypes: 'カード種別リスト',
  rarities: 'レアリティリスト',
  hallOfFames: '殿堂区分リスト',
  keywords: '検索用キーワードリスト',
  races: '種族リスト',
} as const;

/**
 * ソートオプションの宣言的定義
 */
export const SORT_OPTIONS: readonly { key: CardSortKey; label: string }[] = [
  { key: 'code_desc', label: '新しい順（収録順）' },
  { key: 'code_asc', label: '古い順（収録順）' },
  { key: 'cost_asc', label: 'コスト低い順' },
  { key: 'cost_desc', label: 'コスト高い順' },
  { key: 'power_desc', label: 'パワー高い順' },
  { key: 'power_asc', label: 'パワー低い順' },
  { key: 'yomi_asc', label: '五十音順' },
] as const;
