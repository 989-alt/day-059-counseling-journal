// @ts-check
const { test, expect } = require('@playwright/test');

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    window.localStorage.clear();
  });
});

test('최초 실행 시 비밀번호 설정 후 잠금 해제되어 메인 화면이 보인다', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('form-setup')).toBeVisible();

  await page.getByTestId('setup-password').fill('1234');
  await page.getByTestId('setup-password-confirm').fill('1234');
  await page.getByTestId('setup-submit-btn').click();

  await expect(page.locator('#screen-main')).toBeVisible();
  await expect(page.locator('#screen-lock')).toBeHidden();
});

test('설정한 비밀번호와 다른 비밀번호를 입력하면 거부된다', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('setup-password').fill('1234');
  await page.getByTestId('setup-password-confirm').fill('1234');
  await page.getByTestId('setup-submit-btn').click();
  await expect(page.locator('#screen-main')).toBeVisible();

  // 수동 잠금 후 오답 입력
  await page.getByTestId('btn-manual-lock').click();
  await expect(page.getByTestId('form-login')).toBeVisible();

  await page.getByTestId('login-password').fill('wrong-password');
  await page.getByTestId('login-submit-btn').click();

  await expect(page.getByTestId('lock-error')).toHaveText('비밀번호가 올바르지 않습니다.');
  await expect(page.locator('#screen-main')).toBeHidden();

  await page.getByTestId('login-password').fill('1234');
  await page.getByTestId('login-submit-btn').click();
  await expect(page.locator('#screen-main')).toBeVisible();
});

test('상담 기록을 추가하면 카드 목록에 표시된다', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('setup-password').fill('1234');
  await page.getByTestId('setup-password-confirm').fill('1234');
  await page.getByTestId('setup-submit-btn').click();

  await page.evaluate(() => {
    window.__addEntry({
      studentName: '김민준',
      date: '2026-07-10',
      type: '학업',
      content: '수학 문제 풀이에 어려움을 느낌',
      followUp: '방과후 보충 지도 예정',
    });
  });

  await expect(page.getByTestId('entry-list')).toContainText('김민준');
  await expect(page.getByTestId('entry-list')).toContainText('수학 문제 풀이에 어려움을 느낌');

  const entries = await page.evaluate(() => window.__getEntries());
  expect(entries.length).toBe(1);
  expect(entries[0].studentName).toBe('김민준');
});

test('학생 이름 검색과 유형 필터가 정상 동작한다', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('setup-password').fill('1234');
  await page.getByTestId('setup-password-confirm').fill('1234');
  await page.getByTestId('setup-submit-btn').click();

  await page.evaluate(() => {
    window.__addEntry({ studentName: '이서연', date: '2026-07-01', type: '교우', content: '친구와 다툼' });
    window.__addEntry({ studentName: '박도윤', date: '2026-07-02', type: '학업', content: '집중력 저하' });
  });

  await expect(page.getByTestId('entry-list')).toContainText('이서연');
  await expect(page.getByTestId('entry-list')).toContainText('박도윤');

  await page.getByTestId('search-input').fill('이서연');
  await expect(page.getByTestId('entry-list')).toContainText('이서연');
  await expect(page.getByTestId('entry-list')).not.toContainText('박도윤');

  await page.getByTestId('search-input').fill('');
  await page.getByTestId('filter-type').selectOption('학업');
  await expect(page.getByTestId('entry-list')).toContainText('박도윤');
  await expect(page.getByTestId('entry-list')).not.toContainText('이서연');
});

test('상담 기록을 삭제하면 목록에서 사라진다', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('setup-password').fill('1234');
  await page.getByTestId('setup-password-confirm').fill('1234');
  await page.getByTestId('setup-submit-btn').click();

  const entry = await page.evaluate(() => window.__addEntry({
    studentName: '최지우',
    date: '2026-07-05',
    type: '가정',
    content: '가정 형편 관련 상담',
  }));

  await expect(page.getByTestId('entry-list')).toContainText('최지우');

  page.once('dialog', (dialog) => dialog.accept());
  await page.getByTestId(`entry-delete-${entry.id}`).click();

  await expect(page.getByTestId('entry-list')).not.toContainText('최지우');
  const entries = await page.evaluate(() => window.__getEntries());
  expect(entries.length).toBe(0);
});

test('상담 기록과 비밀번호는 새 페이지(같은 컨텍스트)에서도 유지된다', async ({ page, context }) => {
  await page.goto('/');
  await page.getByTestId('setup-password').fill('5678');
  await page.getByTestId('setup-password-confirm').fill('5678');
  await page.getByTestId('setup-submit-btn').click();

  await page.evaluate(() => {
    window.__addEntry({ studentName: '정하윤', date: '2026-07-08', type: '생활', content: '지각이 잦음' });
  });

  const page2 = await context.newPage();
  await page2.goto('/');
  await expect(page2.getByTestId('form-login')).toBeVisible();

  const ok = await page2.evaluate(() => window.__login('5678'));
  expect(ok).toBe(true);
  await expect(page2.locator('#screen-main')).toBeVisible();
  await expect(page2.getByTestId('entry-list')).toContainText('정하윤');
});

test('비밀번호를 변경한 후에는 새 비밀번호로만 잠금 해제된다', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('setup-password').fill('1234');
  await page.getByTestId('setup-password-confirm').fill('1234');
  await page.getByTestId('setup-submit-btn').click();

  await page.getByTestId('btn-open-settings').click();
  await expect(page.getByTestId('modal-settings')).toBeVisible();

  await page.getByTestId('current-password-input').fill('1234');
  await page.getByTestId('new-password-input').fill('4321');
  await page.getByTestId('new-password-confirm-input').fill('4321');
  await page.getByTestId('change-password-submit-btn').click();

  await expect(page.getByTestId('password-change-error')).toHaveText('');

  await page.getByTestId('settings-close-btn').click();
  await page.getByTestId('btn-manual-lock').click();

  const failed = await page.evaluate(() => window.__login('1234'));
  expect(failed).toBe(false);

  const succeeded = await page.evaluate(() => window.__login('4321'));
  expect(succeeded).toBe(true);
});

test('자동 잠금 시간이 지나면 강제 체크 시 잠금 화면으로 돌아간다', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('setup-password').fill('1234');
  await page.getByTestId('setup-password-confirm').fill('1234');
  await page.getByTestId('setup-submit-btn').click();

  await page.evaluate(() => window.__setAutoLockMinutes(1));
  await expect(page.locator('#screen-main')).toBeVisible();

  await page.evaluate(() => window.__forceAutoLockCheck());

  await expect(page.locator('#screen-lock')).toBeVisible();
  await expect(page.getByTestId('form-login')).toBeVisible();
});
