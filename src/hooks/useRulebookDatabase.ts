import { useCallback, useEffect, useState } from 'react';
import type { RulebookDatabase } from '../types/ruling';
import { buildRulebookDatabase } from '../utils/rulebookParser';

interface UseRulebookDatabaseResult {
  rulebook: RulebookDatabase | null;
  loading: boolean;
  error: string | null;
  reload: () => Promise<void>;
}

/**
 * public/rulebook/ 配下の公式総合ゲームルール・FAQ・タイミング早見表CSVを
 * 並列読み込みし、検索用インデックスを構築するフック。
 */
export function useRulebookDatabase(): UseRulebookDatabaseResult {
  const [rulebook, setRulebook] = useState<RulebookDatabase | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const base = (import.meta.env.BASE_URL || './').replace(/\/?$/, '/');
      const prefix = `${base}rulebook/`;

      const [rulesRes, timingRes, faqRes, idxRes, rulesMetaRes, faqMetaRes] =
        await Promise.all([
          fetch(`${prefix}comprehensive_rules.csv`),
          fetch(`${prefix}timing_and_resolution.csv`),
          fetch(`${prefix}faq_rulings.csv`),
          fetch(`${prefix}card_to_faq_index.csv`),
          fetch(`${prefix}rules_meta.json`).catch(() => null),
          fetch(`${prefix}faq_meta.json`).catch(() => null),
        ]);

      if (!rulesRes.ok || !timingRes.ok || !faqRes.ok || !idxRes.ok) {
        throw new Error(
          `ルールブックデータの取得に失敗しました (${rulesRes.status}/${timingRes.status}/${faqRes.status}/${idxRes.status})`,
        );
      }

      const [
        comprehensiveRulesCsv,
        timingCsv,
        faqRulingsCsv,
        cardToFaqIndexCsv,
        rulesMetaJson,
        faqMetaJson,
      ] = await Promise.all([
        rulesRes.text(),
        timingRes.text(),
        faqRes.text(),
        idxRes.text(),
        rulesMetaRes && rulesMetaRes.ok ? rulesMetaRes.json() : undefined,
        faqMetaRes && faqMetaRes.ok ? faqMetaRes.json() : undefined,
      ]);

      const built = buildRulebookDatabase({
        comprehensiveRulesCsv,
        timingCsv,
        faqRulingsCsv,
        cardToFaqIndexCsv,
        rulesMetaJson,
        faqMetaJson,
      });

      setRulebook(built);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'ルールブックデータの読み込みに失敗しました',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return { rulebook, loading, error, reload: load };
}
