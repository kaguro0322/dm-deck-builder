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
  /** 複数面・ハイパーモード・合体クリーチャー対応列 */
  face2ImageUrl: ['第2面_画像URL', '第2面画像URL'],
  face3ImageUrl: ['第3面_画像URL', '第3面画像URL'],
  face4ImageUrl: ['第4面_画像URL', '第4面画像URL'],
  faceSize: ['面サイズ'],
  face2Power: ['第2面_パワー', '第2面パワー'],
  face3Power: ['第3面_パワー', '第3面パワー'],
  face4Power: ['第4面_パワー', '第4面パワー'],
  /** 将来スプレッドシートへ追加されうる拡張列（シミュレーター互換） */
  belongingZone: ['所属ゾーン'],
} as const;

/**
 * スプレッドシート内部での読み上げ・検証管理用メタ列
 * （カード詳細画面の「追加情報」欄を煩雑にしないよう表示対象から除外する）
 */
export const INTERNAL_META_HEADERS: ReadonlySet<string> = new Set([
  'よみ_カタカナ',
  'イントネーション',
  'ルビ根拠',
  'イントネーション根拠',
  '公式ソースURL_メモ',
  '優先度Tier',
  '検証ステータス',
]);

/**
 * 既知の標準列および内部管理列の集合（これ以外の未知列は card.extraFields へ自動格納）
 */
export const KNOWN_STANDARD_HEADERS: ReadonlySet<string> = new Set([
  ...Object.values(CARD_COLUMN_ALIASES).flat(),
  ...INTERNAL_META_HEADERS,
]);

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
