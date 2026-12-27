import { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Clock,
  ExternalLink,
  Filter,
  HelpCircle,
  Layers,
  Loader2,
  RefreshCw,
  Scale,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import type { Card, DeckData } from '../types';
import type {
  FaqRuling,
  RulebookDatabase,
} from '../types/ruling';
import { normalizeCompactText } from '../utils/normalize';
import {
  buildOfficialQaSearchUrl,
  searchComprehensiveRules,
  searchFaqs,
} from '../utils/rulebookParser';

export type RulingSubTab = 'faq' | 'rules' | 'timing';

export interface ExternalRulingRequest {
  mode: RulingSubTab;
  query: string;
  nonce: number;
}

interface RulingSearchPanelProps {
  rulebook: RulebookDatabase | null;
  loading: boolean;
  error: string | null;
  onReload: () => void;
  deck: DeckData;
  cardMap: Map<string, Card>;
  onSelectCard: (card: Card) => void;
  externalRequest?: ExternalRulingRequest | null;
}

const RULE_QUICK_PRESETS = [
  { label: '置換(609)', query: '609' },
  { label: '実行宣言(601)', query: '601' },
  { label: '使用宣言(603.2e)', query: '603.2e' },
  { label: '保留状態(409)', query: '409' },
  { label: '攻撃時(506)', query: '506' },
  { label: 'ブレイク(509)', query: '509' },
  { label: 'ターン終了(511)', query: '511' },
  { label: '状況起因(703)', query: '703' },
  { label: 'バトル後(701.13)', query: '701.13' },
];

const INITIAL_FAQ_LIMIT = 40;
const INITIAL_RULE_LIMIT = 40;

/**
 * 裁定・総合ルール・タイミング早見表を検索するパネル
 */
export function RulingSearchPanel({
  rulebook,
  loading,
  error,
  onReload,
  deck,
  cardMap,
  onSelectCard,
  externalRequest,
}: RulingSearchPanelProps) {
  const [subTab, setSubTab] = useState<RulingSubTab>('faq');

  // FAQ検索状態
  const [faqQuery, setFaqQuery] = useState('');
  const [faqCategory, setFaqCategory] = useState('');
  const [onlyCurrentDeck, setOnlyCurrentDeck] = useState(false);
  const [faqVisibleLimit, setFaqVisibleLimit] = useState(INITIAL_FAQ_LIMIT);

  // 総合ルール検索状態
  const [ruleQuery, setRuleQuery] = useState('');
  const [ruleChapter, setRuleChapter] = useState('');
  const [ruleTag, setRuleTag] = useState('');
  const [ruleVisibleLimit, setRuleVisibleLimit] = useState(INITIAL_RULE_LIMIT);

  // タイミング早見表検索状態
  const [timingQuery, setTimingQuery] = useState('');

  // カード詳細モーダル等からの外部遷移リクエストを反映
  useEffect(() => {
    if (!externalRequest) return;
    setSubTab(externalRequest.mode);
    if (externalRequest.mode === 'faq') {
      setFaqQuery(externalRequest.query);
      setFaqCategory('');
      setOnlyCurrentDeck(false);
      setFaqVisibleLimit(INITIAL_FAQ_LIMIT);
    } else if (externalRequest.mode === 'rules') {
      setRuleQuery(externalRequest.query);
      setRuleChapter('');
      setRuleTag('');
      setRuleVisibleLimit(INITIAL_RULE_LIMIT);
    } else {
      setTimingQuery(externalRequest.query);
    }
  }, [externalRequest]);

  // カード名（ツインパクト各面含む）から Card オブジェクトを高速逆引きするマップ
  const cardByNameCompact = useMemo(() => {
    const map = new Map<string, Card>();
    for (const card of cardMap.values()) {
      const fullKey = normalizeCompactText(card.name);
      if (fullKey && !map.has(fullKey)) map.set(fullKey, card);
      if (card.name.includes(' / ')) {
        for (const face of card.name.split(' / ')) {
          const fk = normalizeCompactText(face);
          if (fk && !map.has(fk)) map.set(fk, card);
        }
      }
    }
    return map;
  }, [cardMap]);

  // 現在のデッキ採用カードID・カード名集合
  const { deckCardIds, deckCardNamesCompact } = useMemo(() => {
    const ids = new Set<string>();
    const names = new Set<string>();
    for (const entries of Object.values(deck.zones)) {
      for (const entry of entries) {
        ids.add(entry.cardId);
        const card = cardMap.get(entry.cardId);
        if (card) {
          names.add(normalizeCompactText(card.name));
          if (card.name.includes(' / ')) {
            for (const face of card.name.split(' / ')) {
              const fk = normalizeCompactText(face);
              if (fk) names.add(fk);
            }
          }
        }
      }
    }
    return { deckCardIds: ids, deckCardNamesCompact: names };
  }, [deck.zones, cardMap]);

  // 現在デッキに関連するFAQ総件数（トグルボタンのバッジ用）
  const deckRelatedFaqCount = useMemo(() => {
    if (!rulebook || deckCardIds.size === 0) return 0;
    return searchFaqs(rulebook, {
      query: '',
      category: '',
      deckCardIds,
      deckCardNamesCompact,
      onlyCurrentDeck: true,
    }).length;
  }, [rulebook, deckCardIds, deckCardNamesCompact]);

  // FAQ検索結果
  const filteredFaqs = useMemo(
    () =>
      searchFaqs(rulebook, {
        query: faqQuery,
        category: faqCategory,
        deckCardIds,
        deckCardNamesCompact,
        onlyCurrentDeck,
      }),
    [rulebook, faqQuery, faqCategory, deckCardIds, deckCardNamesCompact, onlyCurrentDeck],
  );

  useEffect(() => {
    setFaqVisibleLimit(INITIAL_FAQ_LIMIT);
  }, [faqQuery, faqCategory, onlyCurrentDeck]);

  // 総合ルール検索結果
  const filteredRules = useMemo(
    () =>
      searchComprehensiveRules(rulebook, {
        query: ruleQuery,
        chapterNum: ruleChapter,
        tag: ruleTag,
      }),
    [rulebook, ruleQuery, ruleChapter, ruleTag],
  );

  useEffect(() => {
    setRuleVisibleLimit(INITIAL_RULE_LIMIT);
  }, [ruleQuery, ruleChapter, ruleTag]);

  // タイミング早見表フィルタ
  const filteredTimings = useMemo(() => {
    if (!rulebook) return [];
    const q = normalizeCompactText(timingQuery);
    if (!q) return rulebook.timings;
    return rulebook.timings.filter((row) =>
      normalizeCompactText(
        `${row.phaseName} ${row.substepName} ${row.category} ${row.autoActionOrTrigger} ${row.declarationWindow} ${row.resolutionOrder} ${row.expiryCleanup} ${row.officialRules.join(' ')}`,
      ).includes(q),
    );
  }, [rulebook, timingQuery]);

  const jumpToRuleRef = (ref: string) => {
    const clean = ref.replace(/-[a-z]$/, '').trim();
    setSubTab('rules');
    setRuleQuery(clean);
    setRuleChapter('');
    setRuleTag('');
  };

  const renderCardChip = (
    cardName: string,
    role: 'target' | 'similar' | 'referenced',
    keyPrefix: string,
  ) => {
    const matched = cardByNameCompact.get(normalizeCompactText(cardName));
    const roleClass =
      role === 'similar'
        ? 'border-amber-500/40 bg-amber-500/10 text-amber-700 hover:bg-amber-500/20 dark:text-amber-300'
        : role === 'referenced'
          ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300'
          : 'border-indigo-500/40 bg-indigo-500/10 text-indigo-700 hover:bg-indigo-500/20 dark:text-indigo-300';
    const prefix =
      role === 'similar' ? '類似: ' : role === 'referenced' ? '参照: ' : '';

    if (matched) {
      return (
        <button
          key={`${keyPrefix}-${cardName}`}
          type="button"
          onClick={() => onSelectCard(matched)}
          className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[11px] font-semibold transition ${roleClass}`}
          title={`《${matched.name}》のカード詳細を開く`}
        >
          <span>
            {prefix}《{cardName}》
          </span>
        </button>
      );
    }

    return (
      <span
        key={`${keyPrefix}-${cardName}`}
        className={`inline-flex items-center rounded-md border px-1.5 py-0.5 text-[11px] font-medium opacity-80 ${roleClass}`}
      >
        {prefix}《{cardName}》
      </span>
    );
  };

  const renderFaqCard = (faq: FaqRuling) => (
    <article
      key={faq.qaId}
      className="space-y-2 rounded-xl border border-slate-200 bg-white p-3 shadow-2xs dark:border-slate-800 dark:bg-slate-900"
    >
      {/* ヘッダー行 */}
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="rounded bg-indigo-600/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-indigo-700 dark:text-indigo-300">
            QA #{faq.qaId}
          </span>
          {faq.updatedDate && (
            <span className="text-[10px] text-slate-500 dark:text-slate-400">
              更新: {faq.updatedDate}
            </span>
          )}
          {faq.ruleCategories.slice(0, 3).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setFaqCategory(cat === faqCategory ? '' : cat)}
              className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600 transition hover:bg-indigo-500/15 hover:text-indigo-600 dark:bg-slate-800 dark:text-slate-300 dark:hover:text-indigo-300"
            >
              {cat}
            </button>
          ))}
        </div>
        <a
          href={faq.sourceUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-[10px] font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
        >
          公式Q&A
          <ExternalLink className="h-3 w-3" />
        </a>
      </div>

      {/* 関連カードチップ（クリックでカード詳細を開く） */}
      {(faq.targetCards.length > 0 ||
        faq.similarCards.length > 0 ||
        faq.referencedCards.length > 0) && (
        <div className="flex flex-wrap gap-1">
          {faq.targetCards.map((c) => renderCardChip(c, 'target', `${faq.qaId}-t`))}
          {faq.similarCards.map((c) => renderCardChip(c, 'similar', `${faq.qaId}-s`))}
          {faq.referencedCards.map((c) =>
            renderCardChip(c, 'referenced', `${faq.qaId}-r`),
          )}
        </div>
      )}

      {/* 質問 */}
      <div className="rounded-lg bg-slate-50 p-2.5 text-xs leading-relaxed text-slate-800 dark:bg-slate-950/70 dark:text-slate-200">
        <span className="mr-1.5 inline-flex h-4 w-4 items-center justify-center rounded bg-indigo-600 text-[10px] font-extrabold text-white">
          Q
        </span>
        <span className="whitespace-pre-wrap">{faq.question}</span>
      </div>

      {/* 回答 */}
      <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/5 p-2.5 text-xs leading-relaxed text-slate-900 dark:text-slate-100">
        <span className="mr-1.5 inline-flex h-4 w-4 items-center justify-center rounded bg-emerald-600 text-[10px] font-extrabold text-white">
          A
        </span>
        <span className="whitespace-pre-wrap">{faq.answer}</span>
      </div>

      {/* 関連条文・関連QAフッター */}
      {(faq.relatedRuleIds.length > 0 || faq.relatedQaIds.length > 0 || faq.localNotes) && (
        <div className="space-y-1.5 pt-0.5">
          {faq.localNotes && (
            <div className="rounded-md bg-amber-500/10 px-2 py-1 text-[11px] text-amber-800 dark:text-amber-300">
              メモ: {faq.localNotes}
            </div>
          )}
          <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
            {faq.relatedRuleIds.length > 0 && (
              <>
                <span className="font-semibold text-slate-500">関連条文:</span>
                {faq.relatedRuleIds.map((ref) => (
                  <button
                    key={ref}
                    type="button"
                    onClick={() => jumpToRuleRef(ref)}
                    className="rounded border border-slate-300 bg-slate-100 px-1.5 py-0.5 font-mono font-bold text-slate-700 hover:border-indigo-500 hover:text-indigo-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:text-indigo-300"
                    title="総合ゲームルールの該当条文を表示"
                  >
                    [{ref}]
                  </button>
                ))}
              </>
            )}
            {faq.relatedQaIds.length > 0 && (
              <>
                <span className="ml-1 font-semibold text-slate-500">関連QA:</span>
                {faq.relatedQaIds.slice(0, 5).map((relId) => {
                  const existsLocally = rulebook?.faqMap.has(relId);
                  return existsLocally ? (
                    <button
                      key={relId}
                      type="button"
                      onClick={() => {
                        setFaqQuery(relId);
                        setFaqCategory('');
                        setOnlyCurrentDeck(false);
                      }}
                      className="rounded bg-indigo-500/10 px-1.5 py-0.5 font-mono font-semibold text-indigo-700 hover:bg-indigo-500/20 dark:text-indigo-300"
                    >
                      #{relId}
                    </button>
                  ) : (
                    <a
                      key={relId}
                      href={`https://dm.takaratomy.co.jp/rule/qa/${relId}/`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-0.5 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-slate-600 hover:text-indigo-600 dark:bg-slate-800 dark:text-slate-400"
                    >
                      #{relId}
                      <ExternalLink className="h-2.5 w-2.5" />
                    </a>
                  );
                })}
              </>
            )}
          </div>
        </div>
      )}
    </article>
  );

  if (loading && !rulebook) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-slate-500 dark:text-slate-400">
        <Loader2 className="h-7 w-7 animate-spin text-indigo-500" />
        <p className="text-xs font-semibold">公式ルール・FAQデータを読み込み中...</p>
      </div>
    );
  }

  if (error && !rulebook) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
        <p className="text-xs font-semibold text-rose-500">{error}</p>
        <button
          type="button"
          onClick={onReload}
          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-indigo-500"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          再読み込み
        </button>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col bg-slate-50 dark:bg-slate-950">
      {/* ヘッダー＆サブタブ切替 */}
      <div className="space-y-2 border-b border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Scale className="h-4 w-4 text-indigo-500" />
            <h2 className="text-xs font-bold text-slate-900 dark:text-white">
              公式裁定・総合ルール検索
            </h2>
          </div>
          {rulebook && (
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-400">
              {rulebook.meta.rulesVersion} ・ FAQ {rulebook.meta.totalFaqs.toLocaleString()}件
            </span>
          )}
        </div>

        <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1 text-[11px] font-bold dark:bg-slate-950">
          <button
            type="button"
            onClick={() => setSubTab('faq')}
            className={`inline-flex items-center justify-center gap-1 rounded-md py-1.5 transition ${
              subTab === 'faq'
                ? 'bg-white text-indigo-600 shadow-2xs dark:bg-slate-800 dark:text-indigo-300'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <HelpCircle className="h-3.5 w-3.5" />
            公式FAQ
          </button>
          <button
            type="button"
            onClick={() => setSubTab('rules')}
            className={`inline-flex items-center justify-center gap-1 rounded-md py-1.5 transition ${
              subTab === 'rules'
                ? 'bg-white text-indigo-600 shadow-2xs dark:bg-slate-800 dark:text-indigo-300'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" />
            総合ルール
          </button>
          <button
            type="button"
            onClick={() => setSubTab('timing')}
            className={`inline-flex items-center justify-center gap-1 rounded-md py-1.5 transition ${
              subTab === 'timing'
                ? 'bg-white text-indigo-600 shadow-2xs dark:bg-slate-800 dark:text-indigo-300'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <Clock className="h-3.5 w-3.5" />
            処理順早見
          </button>
        </div>

        {/* サブタブ別 検索コントロール */}
        {subTab === 'faq' && (
          <div className="space-y-2">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={faqQuery}
                onChange={(e) => setFaqQuery(e.target.value)}
                placeholder="カード名・キーワード・QA番号で検索（例: かわりに / アーテル）"
                className="w-full rounded-lg border border-slate-300 bg-slate-50 py-1.5 pr-8 pl-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
              {faqQuery && (
                <button
                  type="button"
                  onClick={() => setFaqQuery('')}
                  className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                  aria-label="検索語をクリア"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setOnlyCurrentDeck((v) => !v)}
                className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-bold transition ${
                  onlyCurrentDeck
                    ? 'border-indigo-500 bg-indigo-600 text-white'
                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                <Layers className="h-3 w-3" />
                現在のデッキ関連 ({deckRelatedFaqCount})
              </button>

              <select
                value={faqCategory}
                onChange={(e) => setFaqCategory(e.target.value)}
                className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <option value="">すべてのカテゴリ</option>
                {rulebook?.faqCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        {subTab === 'rules' && (
          <div className="space-y-2">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={ruleQuery}
                onChange={(e) => setRuleQuery(e.target.value)}
                placeholder="条文番号・用語で検索（例: 609 / かわりに / 保留状態 / 状況起因）"
                className="w-full rounded-lg border border-slate-300 bg-slate-50 py-1.5 pr-8 pl-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
              {ruleQuery && (
                <button
                  type="button"
                  onClick={() => setRuleQuery('')}
                  className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                  aria-label="クリア"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <select
                value={ruleChapter}
                onChange={(e) => setRuleChapter(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <option value="">すべての章</option>
                {rulebook?.ruleChapters.map((ch) => (
                  <option key={ch.num} value={ch.num}>
                    {ch.num}. {ch.title}
                  </option>
                ))}
              </select>
              <select
                value={ruleTag}
                onChange={(e) => setRuleTag(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <option value="">すべてのテーマタグ</option>
                {rulebook?.ruleTags.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap gap-1">
              {RULE_QUICK_PRESETS.map((p) => (
                <button
                  key={p.query}
                  type="button"
                  onClick={() => {
                    setRuleQuery(p.query);
                    setRuleChapter('');
                    setRuleTag('');
                  }}
                  className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 transition hover:bg-indigo-500/15 hover:text-indigo-600 dark:bg-slate-800 dark:text-slate-300 dark:hover:text-indigo-300"
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {subTab === 'timing' && (
          <div className="relative">
            <Filter className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={timingQuery}
              onChange={(e) => setTimingQuery(e.target.value)}
              placeholder="フェイズ・処理種別で絞り込み（例: 攻撃 / 置換 / S・トリガー）"
              className="w-full rounded-lg border border-slate-300 bg-slate-50 py-1.5 pr-8 pl-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
            {timingQuery && (
              <button
                type="button"
                onClick={() => setTimingQuery('')}
                className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-slate-400"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* コンテンツ一覧エリア */}
      <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto p-3">
        {/* === 1. 公式FAQタブ === */}
        {subTab === 'faq' && (
          <>
            <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
              <span>
                ヒット件数:{' '}
                <strong className="text-slate-900 dark:text-white">
                  {filteredFaqs.length.toLocaleString()}
                </strong>{' '}
                / {(rulebook?.meta.totalFaqs ?? 0).toLocaleString()} 件
              </span>
              {(faqQuery || faqCategory || onlyCurrentDeck) && (
                <button
                  type="button"
                  onClick={() => {
                    setFaqQuery('');
                    setFaqCategory('');
                    setOnlyCurrentDeck(false);
                  }}
                  className="font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                >
                  条件クリア
                </button>
              )}
            </div>

            {filteredFaqs.length === 0 ? (
              <div className="space-y-3 rounded-xl border border-dashed border-slate-300 bg-white p-5 text-center dark:border-slate-700 dark:bg-slate-900">
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  ローカル収録済みの公式FAQに一致する裁定が見つかりませんでした。
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  タカラトミー公式Q&Aサイトで直接検索するか、`rulebook/scripts/sync_official_faq.mjs` で該当カードを追加同期できます。
                </p>
                <a
                  href={buildOfficialQaSearchUrl(faqQuery)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-indigo-500"
                >
                  公式Q&Aで{faqQuery ? `「${faqQuery}」を` : ''}検索
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            ) : (
              <>
                {filteredFaqs.slice(0, faqVisibleLimit).map(renderFaqCard)}
                {filteredFaqs.length > faqVisibleLimit && (
                  <button
                    type="button"
                    onClick={() => setFaqVisibleLimit((n) => n + 50)}
                    className="w-full rounded-xl border border-slate-300 bg-white py-2 text-xs font-bold text-indigo-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-indigo-400"
                  >
                    さらに表示（残り {(filteredFaqs.length - faqVisibleLimit).toLocaleString()} 件）
                  </button>
                )}
                <div className="pt-1 text-center">
                  <a
                    href={buildOfficialQaSearchUrl(faqQuery)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-500/30 bg-indigo-500/5 px-3 py-1.5 text-[11px] font-bold text-indigo-700 hover:bg-indigo-500/15 dark:text-indigo-300"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    タカラトミー公式Q&Aでさらに検索
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </>
            )}
          </>
        )}

        {/* === 2. 総合ゲームルールタブ === */}
        {subTab === 'rules' && (
          <>
            <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
              <span>
                ヒット条文:{' '}
                <strong className="text-slate-900 dark:text-white">
                  {filteredRules.length}
                </strong>{' '}
                / {rulebook?.meta.totalRules ?? 0} 条
              </span>
              {(ruleQuery || ruleChapter || ruleTag) && (
                <button
                  type="button"
                  onClick={() => {
                    setRuleQuery('');
                    setRuleChapter('');
                    setRuleTag('');
                  }}
                  className="font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                >
                  条件クリア
                </button>
              )}
            </div>

            {filteredRules.slice(0, ruleVisibleLimit).map((rule) => (
              <div
                key={rule.ruleId}
                className="space-y-1.5 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded bg-indigo-600 px-1.5 py-0.5 font-mono text-[11px] font-extrabold text-white">
                      {rule.ruleId}
                    </span>
                    <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
                      {rule.sectionId}. {rule.sectionTitle}
                    </span>
                  </div>
                  <a
                    href={rule.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                  >
                    PDF p.{rule.pageNum}
                    <ExternalLink className="h-2.5 w-2.5" />
                  </a>
                </div>
                <p className="text-xs leading-relaxed text-slate-800 dark:text-slate-200">
                  {rule.text}
                </p>
                {rule.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {rule.tags.map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => setRuleTag(tag === ruleTag ? '' : tag)}
                        className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-500 hover:bg-indigo-500/15 hover:text-indigo-600 dark:bg-slate-800 dark:text-slate-400"
                      >
                        #{tag}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {filteredRules.length > ruleVisibleLimit && (
              <button
                type="button"
                onClick={() => setRuleVisibleLimit((n) => n + 50)}
                className="w-full rounded-xl border border-slate-300 bg-white py-2 text-xs font-bold text-indigo-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-indigo-400"
              >
                さらに表示（残り {filteredRules.length - ruleVisibleLimit} 条）
              </button>
            )}
          </>
        )}

        {/* === 3. 処理順・タイミング早見表タブ === */}
        {subTab === 'timing' && (
          <div className="space-y-2.5">
            {filteredTimings.map((row) => (
              <div
                key={row.phaseId}
                className="space-y-2 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <div className="flex items-center gap-1.5">
                    <span className="rounded bg-indigo-600/15 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700 dark:text-indigo-300">
                      {row.category}
                    </span>
                    <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                      {row.phaseName}
                      {row.substepName ? ` / ${row.substepName}` : ''}
                    </h3>
                  </div>
                </div>

                <dl className="space-y-1.5 text-[11px]">
                  <div className="rounded-lg bg-slate-50 p-2 dark:bg-slate-950/60">
                    <dt className="font-bold text-slate-500">自動処理・誘発</dt>
                    <dd className="mt-0.5 text-slate-800 dark:text-slate-200">
                      {row.autoActionOrTrigger}
                    </dd>
                  </div>
                  {row.declarationWindow && row.declarationWindow !== 'なし' && (
                    <div className="rounded-lg border border-amber-500/25 bg-amber-500/5 p-2">
                      <dt className="font-bold text-amber-700 dark:text-amber-300">
                        宣言ウィンドウ
                      </dt>
                      <dd className="mt-0.5 text-slate-800 dark:text-slate-200">
                        {row.declarationWindow}
                      </dd>
                    </div>
                  )}
                  <div className="rounded-lg border border-indigo-500/20 bg-indigo-500/5 p-2">
                    <dt className="font-bold text-indigo-700 dark:text-indigo-300">
                      解決順序
                    </dt>
                    <dd className="mt-0.5 text-slate-800 dark:text-slate-200">
                      {row.resolutionOrder}
                    </dd>
                  </div>
                  {row.expiryCleanup && row.expiryCleanup !== 'なし' && (
                    <div className="rounded-lg bg-slate-100 p-2 dark:bg-slate-800/70">
                      <dt className="font-bold text-slate-500 dark:text-slate-400">
                        効果消滅・終了処理
                      </dt>
                      <dd className="mt-0.5 text-slate-800 dark:text-slate-200">
                        {row.expiryCleanup}
                      </dd>
                    </div>
                  )}
                </dl>

                {row.officialRules.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1 pt-0.5">
                    <span className="text-[10px] font-semibold text-slate-500">
                      根拠条文:
                    </span>
                    {row.officialRules.map((ref) => (
                      <button
                        key={ref}
                        type="button"
                        onClick={() => jumpToRuleRef(ref)}
                        className="rounded border border-slate-300 bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-700 hover:border-indigo-500 hover:text-indigo-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                      >
                        [{ref}]
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
