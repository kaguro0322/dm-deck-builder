/**
 * 親リポジトリの rulebook/data/ にある公式ルール・FAQデータを
 * deck-builder/public/rulebook/ へ同期するスクリプト。
 *
 * GitHub Actions 等で deck-builder 単体ビルドされる場合は
 * 既に public/rulebook/ に同梱済みのファイルをそのまま利用して安全に継続する。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DECK_BUILDER_DIR = path.resolve(__dirname, '..');
const SOURCE_DIR = path.resolve(DECK_BUILDER_DIR, '..', 'rulebook', 'data');
const DEST_DIR = path.join(DECK_BUILDER_DIR, 'public', 'rulebook');

const FILES = [
  'comprehensive_rules.csv',
  'timing_and_resolution.csv',
  'faq_rulings.csv',
  'card_to_faq_index.csv',
  'rules_meta.json',
  'faq_meta.json',
];

function main() {
  fs.mkdirSync(DEST_DIR, { recursive: true });

  if (!fs.existsSync(SOURCE_DIR)) {
    // 単体リポジトリ環境：public/rulebook/ に既存ファイルがあるか確認
    const missing = FILES.filter((f) => !fs.existsSync(path.join(DEST_DIR, f)));
    if (missing.length > 0) {
      console.warn(
        `[syncRulebookAssets] 親 rulebook/data が見つからず、未配置ファイルがあります: ${missing.join(', ')}`,
      );
    } else {
      console.log(
        '[syncRulebookAssets] 親 rulebook/data 不在のため、同梱済み public/rulebook/ を使用します。',
      );
    }
    return;
  }

  let copied = 0;
  for (const file of FILES) {
    const src = path.join(SOURCE_DIR, file);
    const dst = path.join(DEST_DIR, file);
    if (fs.existsSync(src)) {
      fs.copyFileSync(src, dst);
      copied++;
    } else {
      console.warn(`[syncRulebookAssets] ソースファイル未検出: ${src}`);
    }
  }
  console.log(
    `[syncRulebookAssets] ${copied}/${FILES.length} ファイルを ${DEST_DIR} へ同期しました。`,
  );
}

main();
