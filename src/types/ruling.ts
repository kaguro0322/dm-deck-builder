/**
 * 公式ルールブック・FAQ裁定データベース関連の型定義
 */

/** 総合ゲームルール1条文 */
export interface ComprehensiveRule {
  ruleId: string;
  chapterNum: string;
  chapterTitle: string;
  sectionId: string;
  sectionTitle: string;
  text: string;
  tags: string[];
  pageNum: number;
  officialVersion: string;
  sourceUrl: string;
  _search: {
    ruleIdLower: string;
    textNorm: string;
    textCompact: string;
    sectionNorm: string;
  };
}

/** 処理タイミング・宣言ウィンドウ・優先順位早見表の1行 */
export interface TimingResolutionRow {
  phaseId: string;
  stepOrder: number;
  phaseName: string;
  substepName: string;
  category: string;
  officialRules: string[];
  autoActionOrTrigger: string;
  declarationWindow: string;
  resolutionOrder: string;
  expiryCleanup: string;
  simulatorHook: string;
}

/** 公式FAQにおけるカード紐付けの役割 */
export type CardFaqRole = 'target' | 'similar' | 'referenced';

/** 公式FAQ 1件 */
export interface FaqRuling {
  qaId: string;
  updatedDate: string;
  publishedTime: string;
  modifiedTime: string;
  ruleCategories: string[];
  relatedRuleIds: string[];
  question: string;
  answer: string;
  targetCards: string[];
  similarCards: string[];
  referencedCards: string[];
  officialCardIds: string[];
  /** 正規化済み（先頭c除去・小文字4桁）のマスターカード識別コード一覧 */
  matchedCardIds: string[];
  relatedQaIds: string[];
  sourceUrl: string;
  lastCheckedAt: string;
  localNotes: string;
  _search: {
    allTextNorm: string;
    allTextCompact: string;
    cardsCompact: string[];
  };
}

/** カード→FAQ逆引き索引の1エントリ */
export interface CardFaqIndexEntry {
  cardName: string;
  masterCardIds: string[];
  role: CardFaqRole;
  qaId: string;
  updatedDate: string;
  ruleCategories: string[];
  questionSummary: string;
  sourceUrl: string;
}

/** 特定カードに紐付いた公式FAQ裁定（該当・類似・参照の役割付き） */
export interface CardRulingMatch {
  faq: FaqRuling;
  roles: CardFaqRole[];
  matchedCardNames: string[];
}

/** カード効果テキストから自動抽出された公式ルールヒント */
export interface AutoRuleHint {
  id: string;
  label: string;
  summary: string;
  ruleIds: string[];
  rules: ComprehensiveRule[];
  tone: 'amber' | 'indigo' | 'emerald' | 'rose' | 'sky' | 'purple';
}

/** ルールブックおよびFAQのメタ情報 */
export interface RulebookMeta {
  rulesVersion: string;
  rulesUpdatedDate: string;
  totalRules: number;
  totalFaqs: number;
  faqLastSyncedAt: string;
  similarCardLinks: number;
}

/** メモリ上に展開済みのルールブック・裁定データベース */
export interface RulebookDatabase {
  rules: ComprehensiveRule[];
  ruleMap: Map<string, ComprehensiveRule>;
  sectionRulesMap: Map<string, ComprehensiveRule[]>;
  timings: TimingResolutionRow[];
  faqs: FaqRuling[];
  faqMap: Map<string, FaqRuling>;
  cardIndexEntries: CardFaqIndexEntry[];
  /** 正規化済み Card.id -> そのカードに関連する CardFaqIndexEntry 配列 */
  byCardId: Map<string, CardFaqIndexEntry[]>;
  /** コンパクト正規化カード名 -> CardFaqIndexEntry 配列 */
  byCardNameCompact: Map<string, CardFaqIndexEntry[]>;
  /** 全FAQカテゴリ一覧 */
  faqCategories: string[];
  /** 全ルール章一覧 */
  ruleChapters: { num: string; title: string }[];
  /** 全ルールタグ一覧 */
  ruleTags: string[];
  meta: RulebookMeta;
}

/** FAQ検索のフィルタ条件 */
export interface FaqSearchOptions {
  query: string;
  category: string;
  deckCardIds?: ReadonlySet<string>;
  deckCardNamesCompact?: ReadonlySet<string>;
  onlyCurrentDeck?: boolean;
}

/** 総合ゲームルール検索のフィルタ条件 */
export interface RuleSearchOptions {
  query: string;
  chapterNum: string;
  tag: string;
}
