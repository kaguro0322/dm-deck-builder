/**
 * デッキ内の4ゾーン識別子（対戦シミュレーターの DeckZoneKey と一致）
 */
export type DeckZoneKey = 'deck' | 'hyperSpatial' | 'gr' | 'external';

/**
 * ゾーン表示名およびCSV出力用ラベル
 */
export type ZoneLabel =
  | 'メインデッキ'
  | '超次元ゾーン'
  | 'GRゾーン'
  | '外部ゾーン';

/**
 * 文明の基本種別
 */
export type CivilizationKey = '光' | '水' | '闇' | '火' | '自然' | 'ゼロ';

/**
 * カード面のサイズ区分（通常縦長 / 横長ワイド / 縦長大型）
 */
export type CardFaceSize = 'normal' | 'wide' | 'tall';

/**
 * 複数面カード・ハイパーモード・合体クリーチャーの1面あたりの情報
 */
export interface CardFaceInfo {
  /** 0始まりの面インデックス */
  index: number;
  /** UIタブ表示用の簡潔なラベル（例: "第1面", "第2面", "合体後", "ハイパーモード"） */
  label: string;
  /** この面のカード名 */
  name: string;
  /** この面の画像URL（専用画像がない場合は第1面画像へフォールバック） */
  imageUrl: string;
  /** 独自の面画像を持つか */
  hasDistinctImage: boolean;
  /** この面の整形済みパワー表示文字列（例: "12,000", "∞", ""） */
  powerRaw: string;
  /** この面の数値化パワー */
  powerNumeric: number | null;
  /** この面のサイズ区分 */
  faceSize: CardFaceSize;
  /** ハイパーモード等の状態変化面か */
  isHyperMode?: boolean;
}

/**
 * カード1件の正規化済みデータモデル
 */
export interface Card {
  /** スプレッドシートの識別コード（例: "28d9"） */
  id: string;
  /** カード名 */
  name: string;
  /** よみ（ひらがな等） */
  yomi: string;
  /** カード種別 */
  cardType: string;
  /** 文明の生文字列（例: "水/闇/自然"） */
  civilization: string;
  /** 分解済み文明配列 */
  civilizations: CivilizationKey[];
  /** 多色かどうか */
  isMulticolor: boolean;
  /** コスト生文字列（例: "4 / 7"） */
  costRaw: string;
  /** 抽出された全コスト数値（ツインパクト等は複数） */
  costs: number[];
  /** 代表コスト（上面・先頭コスト、数値なしの場合は null） */
  primaryCost: number | null;
  /** 種族生文字列 */
  race: string;
  /** 分解済み種族配列 */
  races: string[];
  /** パワー生文字列（第1面） */
  powerRaw: string;
  /** 数値化パワー（∞ は Infinity、空欄・非数値は null） */
  powerNumeric: number | null;
  /** 全表面・裏面・ハイパーモードを含む数値化パワー一覧（パワー範囲検索用） */
  allPowerNumerics: number[];
  /** カード効果全文 */
  effect: string;
  /** 検索用キーワード効果の生文字列 */
  keywordsRaw: string;
  /** 分解済みキーワード配列 */
  keywords: string[];
  /** 収録弾 */
  setName: string;
  /** レアリティ */
  rarity: string;
  /** 殿堂区分 */
  hallOfFame: string;
  /** 公式画像URL（第1面） */
  imageUrl: string;
  /** 全カード面情報（単面カードは1要素、2〜4面・ハイパーモード・合体カードは2要素以上） */
  faces: CardFaceInfo[];
  /** 切り替え可能な複数面のカード画像を持つか */
  hasMultiFaceImages: boolean;
  /** ハイパーモードまたは複数面のパワー情報を持つか */
  hasMultiFacePower: boolean;
  /** 推定または明示された所属ゾーン */
  belongingZone: DeckZoneKey;
  /** 所属ゾーン日本語ラベル */
  belongingZoneLabel: ZoneLabel;
  /** 同名カードのデッキ採用上限（通常4 / 4枚超可能カードは Infinity / 1枚制限テキスト持ちは 1） */
  copyLimitOverride: number | null;
  /** 将来スプレッドシートに追加される未知カラムを保持する拡張領域 */
  extraFields: Record<string, string>;
  /** 事前正規化済み検索インデックス（検索高速化用） */
  _search: {
    nameNorm: string;
    nameCompact: string;
    yomiNorm: string;
    yomiCompact: string;
    idLower: string;
    effectNorm: string;
    keywordsNorm: string;
    raceNorm: string;
    extraNorm: string;
    orderIndex: number;
  };
}

/**
 * フィルタ選択肢マスタ（マスタリストシートまたは全カードリストから生成）
 */
export interface MasterOptions {
  civilizations: string[];
  cardTypes: string[];
  rarities: string[];
  hallOfFames: string[];
  keywords: string[];
  races: string[];
  setNames: string[];
}

/**
 * デッキ内の1カード枠（同名カードを集約して管理）
 */
export interface DeckCardEntry {
  /** 識別コード（Card.id） */
  cardId: string;
  /** 採用枚数（1以上） */
  count: number;
  /** 個別指定の別イラスト画像URL（未設定時はマスター画像を使用） */
  customImageUrl?: string;
}

/**
 * 保存・編集対象のデッキデータモデル
 */
export interface DeckData {
  /** 端末ローカル一意ID */
  id: string;
  /** デッキ名 */
  name: string;
  /** 任意のデッキメモ */
  memo?: string;
  /** 各ゾーンの採用カード一覧 */
  zones: Record<DeckZoneKey, DeckCardEntry[]>;
  /** 切り札指定されたカードの識別コード（任意・1種類） */
  trumpCardId: string | null;
  /** 作成日時 ISO文字列 */
  createdAt: string;
  /** 最終更新日時 ISO文字列 */
  updatedAt: string;
}

/**
 * 文明フィルタの一致モード
 */
export type CivilizationMatchMode = 'or' | 'and' | 'exact';

/**
 * 多色絞り込みモード
 */
export type MulticolorFilterMode = 'all' | 'mono' | 'multi';

/**
 * 検索結果ソートキー
 */
export type CardSortKey =
  | 'code_asc'
  | 'code_desc'
  | 'cost_asc'
  | 'cost_desc'
  | 'power_desc'
  | 'power_asc'
  | 'yomi_asc';

/**
 * カード検索条件モデル
 */
export interface CardSearchFilter {
  /** カード名・よみ・識別コードフリーワード */
  query: string;
  /** 効果テキスト（カード効果＋検索用キーワード効果） */
  effectQuery: string;
  /** 検索用キーワード（複数選択） */
  keywords: string[];
  /** 種族（部分一致） */
  raceQuery: string;
  /** カード種別（複数選択） */
  cardTypes: string[];
  /** レアリティ（複数選択） */
  rarities: string[];
  /** 殿堂区分（空文字はすべて） */
  hallOfFame: string;
  /** 収録弾（空文字はすべて） */
  setName: string;
  /** 最小コスト（空文字は未指定） */
  minCost: string;
  /** 最大コスト（空文字は未指定） */
  maxCost: string;
  /** 最小パワー（空文字は未指定） */
  minPower: string;
  /** 最大パワー（空文字は未指定） */
  maxPower: string;
  /** 含む文明 */
  includeCivs: CivilizationKey[];
  /** 文明一致モード */
  civMatchMode: CivilizationMatchMode;
  /** 多色フィルタ */
  multicolorMode: MulticolorFilterMode;
  /** 除外文明 */
  excludeCivs: CivilizationKey[];
  /** ソート順 */
  sortKey: CardSortKey;
}

/**
 * デッキ警告の種別
 */
export type DeckWarningKind =
  | 'zone_count'
  | 'copy_limit'
  | 'hall_of_fame'
  | 'zone_mismatch'
  | 'info';

/**
 * ルールチェック結果（参考警告のみ・操作はブロックしない）
 */
export interface DeckValidationWarning {
  id: string;
  kind: DeckWarningKind;
  severity: 'warning' | 'info';
  message: string;
  cardId?: string;
  zone?: DeckZoneKey;
}

/**
 * スプレッドシート同期ステータス
 */
export interface CardDbSyncMeta {
  syncedAt: string;
  totalCards: number;
  headers: string[];
  extraHeaders: string[];
  source: 'spreadsheet' | 'cache';
}
