import type { CivilizationKey, DeckZoneKey, ZoneLabel } from '../types';

/**
 * アプリ全体の設定（スプレッドシート情報・ゾーン定義・ルール定数）
 * 将来のルール変更やシート名変更は本ファイルで一元管理できる。
 */
export const SPREADSHEET_CONFIG = {
  spreadsheetId: '1vPHlmIoCghVYR0E-f1w4CUtixu6qdbnPu5s7I1HZv9Y',
  cardsSheetName: '全カードリスト',
  masterSheetName: 'マスタリスト',
  /** 自動バックグラウンド再同期を行うキャッシュ有効期限（ミリ秒：6時間） */
  autoSyncIntervalMs: 6 * 60 * 60 * 1000,
} as const;

/**
 * 文明の基本定義（現行スプレッドシートのマナカーブ配色に準拠）
 */
export const CIVILIZATIONS: readonly {
  key: CivilizationKey;
  label: string;
  shortLabel: string;
  hex: string;
  bgClass: string;
  textClass: string;
  borderClass: string;
  ringClass: string;
}[] = [
  {
    key: '光',
    label: '光',
    shortLabel: '光',
    hex: '#fac02c',
    bgClass: 'bg-amber-400',
    textClass: 'text-amber-950',
    borderClass: 'border-amber-400',
    ringClass: 'ring-amber-400/50',
  },
  {
    key: '水',
    label: '水',
    shortLabel: '水',
    hex: '#1e87e4',
    bgClass: 'bg-sky-500',
    textClass: 'text-white',
    borderClass: 'border-sky-500',
    ringClass: 'ring-sky-500/50',
  },
  {
    key: '闇',
    label: '闇',
    shortLabel: '闇',
    hex: '#7a1fa1',
    bgClass: 'bg-purple-700',
    textClass: 'text-white',
    borderClass: 'border-purple-600',
    ringClass: 'ring-purple-500/50',
  },
  {
    key: '火',
    label: '火',
    shortLabel: '火',
    hex: '#e43935',
    bgClass: 'bg-red-600',
    textClass: 'text-white',
    borderClass: 'border-red-500',
    ringClass: 'ring-red-500/50',
  },
  {
    key: '自然',
    label: '自然',
    shortLabel: '自然',
    hex: '#439f46',
    bgClass: 'bg-emerald-600',
    textClass: 'text-white',
    borderClass: 'border-emerald-500',
    ringClass: 'ring-emerald-500/50',
  },
  {
    key: 'ゼロ',
    label: 'ゼロ',
    shortLabel: '零',
    hex: '#9e9e9e',
    bgClass: 'bg-slate-400',
    textClass: 'text-slate-950',
    borderClass: 'border-slate-400',
    ringClass: 'ring-slate-400/50',
  },
] as const;

export const MULTICOLOR_HEX = '#fa8b00';

/**
 * デッキ4ゾーンの設定（将来の新ゾーン・枚数改定もここを更新するだけで反映可能）
 */
export interface ZoneConfig {
  key: DeckZoneKey;
  label: ZoneLabel;
  shortLabel: string;
  defaultLimit: number;
  exactTarget?: number;
  exactOrZeroTarget?: number;
  defaultCopyLimit: number;
  description: string;
}

export const DECK_ZONES: readonly ZoneConfig[] = [
  {
    key: 'deck',
    label: 'メインデッキ',
    shortLabel: 'メイン',
    defaultLimit: 40,
    exactTarget: 40,
    defaultCopyLimit: 4,
    description: '標準40枚（《13番目の計画》採用時は1枚につき+5枚）',
  },
  {
    key: 'hyperSpatial',
    label: '超次元ゾーン',
    shortLabel: '超次元',
    defaultLimit: 8,
    defaultCopyLimit: 4,
    description: 'サイキック・ドラグハート・デュエルメイト等（最大8枚）',
  },
  {
    key: 'gr',
    label: 'GRゾーン',
    shortLabel: 'GR',
    defaultLimit: 12,
    exactOrZeroTarget: 12,
    defaultCopyLimit: 2,
    description: '超GRクリーチャー（0枚または12枚・同名2枚まで）',
  },
  {
    key: 'external',
    label: '外部ゾーン',
    shortLabel: '外部',
    defaultLimit: 1,
    defaultCopyLimit: 1,
    description: '《零龍》《ドルマゲドンX》等（1枠。零龍は1枚登録で自動展開）',
  },
] as const;

export const ZONE_MAP: Record<DeckZoneKey, ZoneConfig> = {
  deck: DECK_ZONES[0],
  hyperSpatial: DECK_ZONES[1],
  gr: DECK_ZONES[2],
  external: DECK_ZONES[3],
};

/**
 * 4枚超採用可能カードの自動判定パターンおよび手動オーバーライド設定
 * （テキスト表記ゆれ・将来の新規カードにも自動で対応しつつ、必要に応じて個別追加も可能）
 */
export const COPY_LIMIT_RULES = {
  /** 4枚より多くデッキに入れられる効果テキストパターン */
  unlimitedPatterns: [
    /[4４]枚より多くデッキに入れることができる/,
    /何枚でもデッキに入れることができる/,
  ],
  /** デッキに1枚だけ入れられる効果テキストパターン */
  singleOnlyPatterns: [
    /デッキに[1１]枚だけ入れることができる/,
  ],
  /** 識別コード単位の手動上限オーバーライド（例: { "1ebf": Infinity }） */
  manualLimitOverrides: {} as Record<string, number>,
} as const;
