#!/usr/bin/env node
/**
 * 35-Game Portal E2E Smoke Test (Playwright)
 * Usage:
 *   1) npm run build && npm run preview -- --port 4173
 *   2) BASE_URL=http://localhost:4173/dochon-games-portal/ npm run test:e2e
 */
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const BASE_URL = process.env.BASE_URL || 'http://localhost:4173/dochon-games-portal/';

function extractPlayableGameIds() {
  const gamesDataPath = path.resolve(process.cwd(), 'src/data/gamesData.js');
  const content = fs.readFileSync(gamesDataPath, 'utf8');
  const playableSection = content.split('export const COMING_SOON_GAMES')[0] || content;
  const ids = [];
  const re = /id:\s*'([a-z0-9_-]+)'/g;
  let match;
  while ((match = re.exec(playableSection)) !== null) {
    ids.push(match[1]);
  }
  return ids;
}

async function run() {
  let playwright;
  try {
    playwright = await import('playwright');
  } catch {
    console.error('[e2e-smoke] playwright 패키지가 설치되어 있지 않습니다. `npm i -D playwright` 후 다시 실행하세요.');
    process.exit(1);
  }

  const gameIds = extractPlayableGameIds();
  if (gameIds.length === 0) {
    console.error('[e2e-smoke] gamesData.js에서 플레이 가능 게임을 찾지 못했습니다.');
    process.exit(1);
  }

  const browser = await playwright.chromium.launch({ headless: true });
  const failures = [];

  try {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await context.newPage();

    // Hide daily rules modal for automated testing
    await page.addInitScript(() => {
      const d = new Date();
      const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      localStorage.setItem('dochon_rules_hide_today', today);
    });

    for (const id of gameIds) {
      const pageErrors = [];
      const onError = (err) => pageErrors.push(err.message || String(err));
      page.on('pageerror', onError);

      try {
        const target = new URL(BASE_URL);
        target.searchParams.set('game', id);
        await page.goto(target.toString(), { waitUntil: 'domcontentloaded', timeout: 15000 });
        await page.waitForSelector('.game-modal-box', { timeout: 10000 });
        await page.waitForTimeout(450);

        const boundaryVisible = await page.getByText('게임 실행 중 예외가 발생했습니다').isVisible().catch(() => false);
        if (boundaryVisible || pageErrors.length > 0) {
          failures.push({ id, boundaryVisible, pageErrors });
          console.error(`❌ [FAIL] ${id}:`, { boundaryVisible, pageErrors });
        } else {
          console.log(`✅ [PASS] ${id}`);
        }

        await page.keyboard.press('Escape');
        await page.waitForTimeout(150);
      } catch (err) {
        failures.push({ id, error: err.message || String(err) });
        console.error(`❌ [FAIL] ${id}:`, err.message || err);
      } finally {
        page.off('pageerror', onError);
      }
    }

    await context.close();
  } finally {
    await browser.close();
  }

  console.log(`\n[e2e-smoke] 완료: ${gameIds.length - failures.length}/${gameIds.length} 통과`);
  if (failures.length > 0) {
    process.exit(1);
  }
}

run();
