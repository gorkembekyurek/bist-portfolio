/// <reference types="cypress" />
const TX = '.transactions-content';
const CSV = '.csv-import-content';
const HEADER = 'tarih;sembol;tur;adet;fiyat;komisyon';
const BACK = 'ion-button[aria-label="Önceki sayfaya dön"]';
type Seed = [type: 'buy' | 'sell' | 'opening', date: string, symbol: string, quantity: number, price: number, fee: number];
const rows = () => cy.get(`${TX} .tx-list .trade-row`);
const previewRows = () => cy.get(`${CSV} .csv-preview-list .trade-row`);
const confirmImport = () => cy.contains('button', 'Önizlemeyi onayla ve aktar');
const pickFile = (contents: string, fileName = 'islemler.csv') =>
  cy.get(`${CSV} input[type=file]`).selectFile({ contents: Cypress.Buffer.from(contents), fileName, mimeType: 'text/csv' });
const swipeRight = (selector: string) => cy.get(selector)
  .trigger('pointerdown', { eventConstructor: 'PointerEvent', pointerId: 1, isPrimary: true, button: 0, clientX: 30, clientY: 180 })
  .trigger('pointerup', { eventConstructor: 'PointerEvent', pointerId: 1, isPrimary: true, clientX: 210, clientY: 185 });
const onTransactions = () => {
  cy.location('pathname').should('eq', '/transactions');
  cy.get(CSV).should('not.exist');
  cy.get(TX).should('be.visible');
  cy.get('ion-tab-button[tab="transactions"]').should('have.class', 'tab-selected');
};
const onImport = () => {
  cy.location('pathname').should('eq', '/transactions/import');
  cy.get(`${CSV} h1`).should('be.visible').and('have.text', 'CSV ile yükle');
  cy.get('ion-tab-button[tab="transactions"]').should('have.class', 'tab-selected');
};
/** Ionic marks the page that was left only when the transition has finished. Tapping a tab before that can leave the wrong page on screen. */
const settledAway = (content: string) => cy.get(content).closest('.ion-page').should('have.class', 'ion-page-hidden');
const openImport = () => { cy.contains(`${TX} ion-button`, 'CSV ile yükle').click(); onImport(); settledAway(TX); };
/** Answers the delete dialog and waits until it has really closed. */
const answerDelete = (answer: 'İptal' | 'Sil') => {
  cy.get('ion-alert').should('not.have.class', 'overlay-hidden').and('contain', 'Bu kayıt silinecek');
  cy.get('ion-alert').contains('button', answer).click();
  cy.get('ion-alert').should('have.class', 'overlay-hidden');
};
/** Holds the matching request back until release() is called, so that the waiting state can be examined at leisure. */
function hold(method: 'POST' | 'DELETE', url: string) {
  let resolve: () => void = () => {};
  const held = new Promise<void>(done => { resolve = done; });
  cy.intercept(method, url, () => held);
  return () => cy.then(() => resolve());
}
const SEARCH = `${TX} input[aria-label="Sembole göre filtrele"]`;
/** Records what the app tries to download instead of writing it to disk. */
function captureDownload() {
  const file: { name?: string; blob?: Blob } = {};
  cy.window().then(win => {
    const create = win.URL.createObjectURL.bind(win.URL);
    cy.stub(win.URL, 'createObjectURL').callsFake((blob: Blob) => { file.blob = blob; return create(blob); });
    cy.stub(win.HTMLAnchorElement.prototype, 'click').callsFake(function (this: HTMLAnchorElement) { file.name = this.download; });
  });
  return file;
}
/** No sideways scroll, nothing outside the screen, no amount cut off or drawn over its neighbour. */
const expectFits = (content: string) => cy.get(content).should($content => {
  const host = $content[0];
  const scroller = host.shadowRoot!.querySelector<HTMLElement>('.inner-scroll')!;
  const width = host.ownerDocument.documentElement.clientWidth;
  expect(scroller.scrollWidth, 'yatay kaydırma').to.be.at.most(scroller.clientWidth);
  expect(host.ownerDocument.documentElement.scrollWidth, 'belge genişliği').to.be.at.most(width);
  const problems: string[] = [];
  const describe = (element: Element) => `${element.className || element.tagName} "${element.textContent?.slice(0, 40)}"`;
  host.querySelectorAll('.ledger-page *').forEach(element => {
    const box = element.getBoundingClientRect();
    if (box.width && (box.left < -0.5 || box.right > width + 0.5)) problems.push(`ekran dışı: ${describe(element)}`);
  });
  host.querySelectorAll<HTMLElement>('.trade-row-title b, .trade-row-amount, .trade-row-side, .trade-row-sub > span, .tx-summary span').forEach(element => {
    if (element.clientWidth && element.scrollWidth > element.clientWidth + 1) problems.push(`kesik: ${describe(element)}`);
  });
  host.querySelectorAll('.trade-row-top, .trade-row-sub').forEach(line => {
    const [first, second] = Array.from(line.children).map(child => child.getBoundingClientRect());
    const box = line.getBoundingClientRect();
    if (second && first.right > second.left + 0.5) problems.push(`üst üste: ${describe(line)}`);
    if (second && second.right > box.right + 0.5) problems.push(`satırdan taşan: ${describe(line)}`);
  });
  expect(problems).to.deep.equal([]);
});
const expectTouchSized = (selector: string) => cy.get(selector).should($elements => {
  $elements.each((_, element) => {
    const box = element.getBoundingClientRect();
    expect(Math.round(box.height), `${selector} yükseklik`).to.be.at.least(44);
    expect(Math.round(box.width), `${selector} genişlik`).to.be.at.least(44);
  });
});
/** Headless Electron's window is 720px tall and would cut a 844px phone screenshot; enlarge it through DevTools. */
const devtools = (command: string, params: object = {}) => cy.then(() =>
  (Cypress as unknown as { automation: (name: string, data: object) => Promise<unknown> }).automation('remote:debugger:protocol', { command, params }));
/** A key press the browser itself trusts: Cypress's synthetic keys do not activate native buttons reliably. */
const press = (key: string, code: string, keyCode: number, text: string) => {
  devtools('Input.dispatchKeyEvent', { type: 'keyDown', key, code, windowsVirtualKeyCode: keyCode, text, unmodifiedText: text });
  devtools('Input.dispatchKeyEvent', { type: 'keyUp', key, code, windowsVirtualKeyCode: keyCode });
};
/** Phones draw scrollbars over the content; the desktop browser's bar would take 15px away from a 360px screen. */
const phoneScrollbars = (on: boolean) => devtools('Emulation.setScrollbarsHidden', { hidden: on });
const shot = (name: string) => {
  cy.wait(500); // fade-in and row transitions
  cy.screenshot(name, { capture: 'viewport', overwrite: true });
};

describe('Portfolio transaction workflows', () => {
  let token: string;
  beforeEach(() => {
    cy.viewport(1280, 1000);
    cy.request('POST', '/api/auth/register', { email: `e2e-${Date.now()}-${Math.random()}@example.test`, firstName: 'Test', lastName: 'Kullanıcı', password: 'TestPass123' }).then(response => { token = response.body.token; });
    cy.intercept('GET', '**/api/yahoo/**', { chart: { result: [{ meta: { regularMarketPrice: 120, previousClose: 100 } }] } });
  });
  function visit(path: string, theme?: 'light' | 'dark') {
    cy.visit(path, { onBeforeLoad(win) {
      win.localStorage.setItem('bist_auth_token', token);
      if (theme) win.localStorage.setItem('bist_app_settings', JSON.stringify({ theme }));
    } });
  }
  function seed(trades: Seed[]) {
    cy.then(() => cy.request({ method: 'POST', url: '/api/portfolio/import', headers: { Authorization: `Bearer ${token}` },
      body: { transactions: trades.map(([type, date, symbol, quantity, price, fee]) => ({ type, date, symbol, quantity, price, fee })) } }));
  }
  /** What the server really holds, independent of what the screen says. */
  const saved = () => cy.then(() => cy.request({ url: '/api/portfolio', headers: { Authorization: `Bearer ${token}` } })).its('body.transactions');
  it('hides navigation on downward scrolling and restores it on upward scrolling', () => {
    visit('/search');
    cy.viewport(390, 844);
    cy.get('.floating-tab-bar').should('be.visible');
    cy.get('ion-content').then(async elements => { await (elements[0] as HTMLIonContentElement).scrollToPoint(0, 300, 0); });
    cy.get('.floating-tab-bar').should('have.class', 'is-scroll-hidden').and('not.be.visible');
    cy.get('ion-content').then(async elements => { await (elements[0] as HTMLIonContentElement).scrollToPoint(0, 230, 0); });
    cy.get('.floating-tab-bar').should('not.have.class', 'is-scroll-hidden').and('be.visible');
    cy.screenshot('translucent-navigation-mobile', { capture: 'viewport' });
    cy.get('ion-tab-button[tab="settings"]').click();
    cy.location('pathname').should('eq', '/settings');
    cy.get('.floating-tab-bar').should('be.visible');
  });
  it('returns from performance using either the back button or a right swipe', () => {
    cy.intercept('GET', '**/api/portfolio/performance', { points: [], warnings: [] });
    visit('/transactions');
    cy.contains('ion-button', 'Performans').click();
    cy.get('.performance-content ion-button[aria-label="Önceki sayfaya dön"]').filter(':visible').click();
    cy.location('pathname').should('eq', '/transactions');
    visit('/portfolio');
    cy.contains('ion-button', 'Performans grafiği').click();
    cy.get('.performance-swipe-area').trigger('pointerdown', { eventConstructor: 'PointerEvent', pointerId: 1, isPrimary: true, button: 0, clientX: 30, clientY: 180 }).trigger('pointerup', { eventConstructor: 'PointerEvent', pointerId: 1, isPrimary: true, clientX: 210, clientY: 185 });
    cy.location('pathname').should('eq', '/portfolio');
    visit('/performance');
    cy.get('ion-header').should('not.exist');
    cy.get('.performance-content ion-button[aria-label="Önceki sayfaya dön"]').filter(':visible').click();
    cy.location('pathname').should('eq', '/portfolio');
  });
  it('shows transactions back navigation only when opened from performance', () => {
    cy.intercept('GET', '**/api/portfolio/performance', { points: [], warnings: [] });
    visit('/transactions');
    cy.get('.transactions-content .performance-back').should('not.exist');
    visit('/performance');
    cy.get('.performance-content').contains('ion-button', 'İşlem geçmişi').click();
    cy.get('.transactions-content .performance-back').should('not.exist');
    visit('/portfolio');
    cy.contains('ion-button', 'Performans grafiği').click();
    cy.get('.performance-content').contains('ion-button', 'İşlem geçmişi').click();
    cy.get('.transactions-content .performance-back').should('be.visible').click();
    cy.location('pathname').should('eq', '/performance');
    cy.get('.performance-content').contains('ion-button', 'İşlem geçmişi').click();
    cy.get('.back-swipe-area').trigger('pointerdown', { eventConstructor: 'PointerEvent', pointerId: 1, isPrimary: true, button: 0, clientX: 30, clientY: 180 }).trigger('pointerup', { eventConstructor: 'PointerEvent', pointerId: 1, isPrimary: true, clientX: 210, clientY: 185 });
    cy.location('pathname').should('eq', '/performance');
    cy.get('ion-tab-button[tab="transactions"]').click();
    cy.location('pathname').should('eq', '/transactions');
    cy.get('.transactions-content .performance-back').should('not.exist');
  });
  it('keeps tab controls accessible without fixed headers', () => {
    visit('/search');
    cy.get('ion-header').should('not.exist');
    cy.get('ion-searchbar input').type('THYAO');
    cy.contains('.search-result-code', 'THYAO').should('be.visible');
    visit('/watchlist');
    cy.get('ion-header').should('not.exist');
    cy.viewport(390, 844);
    cy.contains('ion-button', 'Hisse ekle').click();
    cy.get('.watchlist-add-panel').should('be.visible');
    cy.contains('ion-button', 'Kapat').click();
    cy.get('.watchlist-add-panel').should('not.exist');
    cy.screenshot('watchlist-heading-mobile', { capture: 'viewport' });
    visit('/settings');
    cy.get('ion-header').should('not.exist');
    cy.contains('h1', 'Ayarlar').should('be.visible');
    cy.screenshot('settings-heading-mobile', { capture: 'viewport' });
    visit('/transactions');
    cy.get('ion-header').should('not.exist');
    cy.contains('ion-button', 'Yeni işlem').should('be.visible');
  });
  it('opens profile settings from settings and preserves saved details on reload', () => {
    visit('/settings');
    cy.get('ion-item[router-link="/profile-settings"], ion-item[href="/profile-settings"]').click();
    cy.contains('.profile-section-header', 'Profil Bilgileri').should('be.visible');
    cy.get('.profile-form-list').first().find('input').eq(1).should('have.value', 'Test').clear().type('Yeni');
    cy.contains('ion-button', 'Bilgileri Kaydet').click();
    cy.reload();
    cy.get('.profile-form-list').first().find('input').eq(1).should('have.value', 'Yeni').and('be.visible');
    cy.contains('.profile-section-header', 'Şifre Değiştir').should('be.visible');
    cy.get('input[autocomplete="current-password"]').type('VisibilityTest123');
    cy.get('ion-button[aria-label="Şifreleri göster"]').click();
    cy.get('input[autocomplete="current-password"]').should('have.attr', 'type', 'text').and('have.value', 'VisibilityTest123');
    cy.get('ion-button[aria-label="Şifreleri gizle"]').click();
    cy.get('input[autocomplete="current-password"]').should('have.attr', 'type', 'password').and('have.value', 'VisibilityTest123');
    visit('/app-settings');
    cy.contains('ion-title', 'Uygulama Ayarları').should('be.visible');
  });
  it('adds a buy, rejects overselling, saves a partial sale and edits the original cost', () => {
    visit('/add');
    cy.get('input[list="trade-symbols"]').type('THYAO');
    cy.get('input[type="date"]').clear().type('2026-01-05');
    cy.get('input[type="number"]').eq(0).type('10');
    cy.get('input[type="number"]').eq(1).type('100');
    cy.get('input[type="number"]').eq(2).clear().type('10');
    cy.contains('button', 'İşlemi kaydet').click();
    cy.contains('h1', 'Alışların, satışların, maliyetin.').should('be.visible');
    rows().should('have.length', 1);
    cy.contains('ion-button', 'Yeni işlem').click();
    cy.get('input[list="trade-symbols"]').should('have.value', '').type('THYAO');
    cy.get('form select').select('sell');
    cy.get('input[type="date"]').clear().type('2026-01-06');
    cy.get('input[type="number"]').eq(0).type('11');
    cy.get('input[type="number"]').eq(1).type('120');
    cy.get('input[type="number"]').eq(2).clear().type('5');
    cy.contains('button', 'İşlemi kaydet').click();
    cy.contains('[role="alert"]', 'fazla satış').should('be.visible');
    cy.get('input[type="number"]').eq(0).clear().type('5');
    cy.contains('button', 'İşlemi kaydet').click();
    rows().should('have.length', 2);
    cy.get(`${TX} .tx-summary`).should('contain', '2 işlem').and('contain', '+90,00 ₺').then(elements => { elements[0].scrollIntoView({ block: 'center' }); }).should('be.visible');
    rows().last().find('.trade-row-main').should('contain', 'Alış').click().should('have.attr', 'aria-expanded', 'true');
    rows().last().contains('button', 'Düzenle').click();
    cy.get('input[type="number"]').eq(1).should('have.value', '100').clear().type('90');
    cy.contains('button', 'Değişiklikleri kaydet').click();
    cy.get(`${TX} .tx-summary`).should('contain', '+140,00 ₺').then(elements => { elements[0].scrollIntoView({ block: 'center' }); }).should('be.visible');
    rows().should('have.length', 2);
    visit('/portfolio');
    cy.contains('.home-name', 'THYAO · 5 lot').should('be.visible');
    cy.contains('.home-value', '600,00').should('be.visible');
    cy.get('select[aria-label="Varlıkları sırala"]').select('symbol');
    cy.get('.home-row').should('have.length', 1).and('be.visible');
    cy.screenshot('portfolio-desktop', { capture: 'viewport' });
    cy.viewport(390, 844);
    cy.screenshot('portfolio-mobile', { capture: 'viewport' });
  });
  it('previews CSV, imports atomically and skips duplicate re-imports', () => {
    visit('/transactions');
    cy.contains('.tx-empty', 'Henüz işlem yok').should('be.visible');
    openImport();
    const csv = `${HEADER}\n2026-01-05;THYAO;alis;10;100;0\n2026-01-06;THYAO;satis;4;120;0`;
    pickFile(csv, 'trades.csv');
    cy.contains(`${CSV} h2`, 'Aktarılacak işlemlerin önizlemesi').should('be.visible');
    previewRows().should('have.length', 2);
    cy.contains('2 geçerli işlem.').should('not.contain', 'zaten mevcut');
    saved().should('have.length', 0); // a preview alone writes nothing
    confirmImport().click();
    cy.contains('[role=status]', 'Aktarım tamamlandı').should('be.visible').and('have.focus').and('have.css', 'outline-style', 'none');
    previewRows().should('not.exist');
    // The list must be current after client-side navigation, without reloading the app.
    cy.contains('button', 'İşlemleri gör').click();
    onTransactions();
    rows().should('have.length', 2);
    cy.get(`${TX} .tx-summary`).should('contain', '2 işlem');

    openImport();
    cy.contains('Aktarım tamamlandı').should('not.exist');
    previewRows().should('not.exist');
    pickFile(csv, 'trades.csv');
    cy.contains('2 kayıt zaten mevcut; tekrar eklenmeyecek.').should('be.visible');
    confirmImport().should('be.enabled').click();
    cy.contains('[role=status]', 'Aktarım tamamlandı').should('be.visible');
    saved().should('have.length', 2);

    // One new, valid row plus one oversell: neither may be written.
    const invalid = csv + '\n2026-01-07;ASELS;alis;5;50;0\n2026-01-08;THYAO;satis;100;120;0';
    pickFile(invalid, 'invalid.csv');
    confirmImport().click();
    cy.contains('[role=alert]', 'fazla satış').should('be.visible');
    previewRows().should('have.length', 4);
    cy.contains('Aktarım tamamlandı').should('not.exist');
    saved().should('have.length', 2);
    cy.get(`${CSV} ${BACK}`).click();
    onTransactions();
    rows().should('have.length', 2).and('not.contain', 'ASELS');
    cy.get(`${TX} .tx-summary`).should('contain', '2 işlem');
    cy.viewport(1280, 850);
    cy.screenshot('transactions-desktop', { capture: 'viewport' });
  });
  it('shows performance gaps for missing prices and never displays a fake -100% loss', () => {
    cy.request({ method: 'POST', url: '/api/portfolio/transactions', headers: { Authorization: `Bearer ${token}` }, body: { symbol: 'THYAO', type: 'buy', date: '2026-01-05', quantity: 10, price: 100, fee: 0 } });
    cy.intercept('GET', '**/api/yahoo/**', { statusCode: 502, body: { error: 'unavailable' } });
    visit('/portfolio');
    cy.contains('Bazı varlıkların fiyatı alınamadı').should('be.visible');
    cy.get('.home-stats').should('be.visible').and('not.contain', '%100');
    cy.get('.home-amount').should('have.text', '—');
    cy.intercept('GET', '**/api/portfolio/performance', { points: [
      { date: '2026-01-05', value: 1000, netInvested: 1000, pnl: 0, missing: [] },
      { date: '2026-01-06', value: null, netInvested: 1000, pnl: null, missing: ['THYAO'] },
      { date: '2026-01-07', value: 1200, netInvested: 1000, pnl: 200, missing: [] },
    ], warnings: [] });
    cy.contains('ion-button', 'Performans grafiği').click();
    cy.get('svg[role=img]').then(elements => { elements[0].scrollIntoView({ block: 'center' }); }).should('be.visible');
    cy.get('.chart-line').invoke('attr', 'd').should('match', /M.*M/);
    cy.contains('summary', 'Grafik verilerini göster').click();
    cy.contains('td', '6 Oca 2026').parent().should('contain', 'THYAO').and('contain', '—');
    cy.screenshot('performance-desktop', { capture: 'viewport' });
  });

  describe('transactions list and the separate CSV import page', () => {
    const THREE: Seed[] = [
      ['opening', '2026-01-05', 'ASELS', 3, 50, 0],
      ['buy', '2026-01-06', 'THYAO', 10, 100, 10],
      ['sell', '2026-01-07', 'THYAO', 4, 120, 2],
    ];
    const TWO_ROWS = `${HEADER}\n2026-01-05;THYAO;alis;10;100;0\n2026-01-06;THYAO;satis;4;120;0`;

    it('keeps file upload off the transactions screen and returns from the import page by button or swipe', () => {
      cy.viewport(390, 844);
      visit('/transactions');
      cy.contains('.tx-empty', 'Henüz işlem yok').should('be.visible');
      cy.get('input[type=file]').should('not.exist');
      cy.get(TX).should('not.contain', 'Örnek şablonu indir').and('not.contain', 'Aktarılacak');
      openImport();
      cy.get(`${CSV} input[type=file]`).should('exist');
      cy.get(CSV).should('not.have.class', 'transactions-content');
      cy.get(`${CSV} ${BACK}`).should('be.visible').click();
      onTransactions();
      openImport();
      swipeRight(`${CSV} .tx-head`);
      onTransactions();
      openImport();
      swipeRight(`${CSV} input[type=file]`);
      onTransactions();
      cy.get(`${TX} .performance-back`).should('not.exist');
    });

    it('goes back to the transactions screen when the import page was opened directly', () => {
      cy.viewport(390, 844);
      visit('/transactions/import');
      onImport();
      cy.get(`${CSV} ${BACK}`).click();
      onTransactions();
      cy.get(`${TX} .performance-back`).should('not.exist');
      visit('/transactions/import');
      onImport();
      swipeRight(`${CSV} .tx-head`);
      onTransactions();
      visit('/transactions/import');
      pickFile(TWO_ROWS);
      confirmImport().click();
      cy.contains('button', 'İşlemleri gör').click();
      onTransactions();
      rows().should('have.length', 2);
    });

    it('still leads back to the transactions screen after switching tabs on the import page', () => {
      cy.viewport(390, 844);
      visit('/transactions');
      openImport();
      cy.get('ion-tab-button[tab="portfolio"]').click();
      cy.location('pathname').should('eq', '/portfolio');
      settledAway(CSV);
      cy.get('ion-tab-button[tab="transactions"]').click();
      onImport(); // the tab remembers where it was left
      settledAway('.home-content');
      cy.get(`${CSV} ${BACK}`).click();
      onTransactions();
      openImport();
      cy.get('ion-tab-button[tab="transactions"]').click();
      onTransactions();
    });

    it('shows every ledger field in the list, filters by symbol and edits from a row', () => {
      seed(THREE);
      cy.viewport(390, 844);
      visit('/transactions');
      rows().should('have.length', 3);
      // newest first
      rows().eq(0).should('contain', 'THYAO').and('contain', 'Satış').and('contain', '7 Oca 2026').and('contain', '4 adet × 120,00 ₺').and('contain', '480,00 ₺');
      rows().eq(0).find('.trade-row-main').should('contain', 'Gerçekleşen K/Z').and('contain', '+74,00 ₺');
      rows().eq(1).should('contain', 'THYAO').and('contain', 'Alış').and('contain', '6 Oca 2026').and('contain', '10 adet × 100,00 ₺').and('contain', '1.000,00 ₺');
      rows().eq(2).should('contain', 'ASELS').and('contain', 'Açılış').and('contain', '5 Oca 2026').and('contain', '150,00 ₺');
      rows().eq(1).find('.trade-row-main').should('not.contain', 'Gerçekleşen K/Z');
      rows().eq(0).find('.trade-row-detail').should('not.be.visible');
      rows().eq(0).find('.trade-row-main').should('have.attr', 'aria-expanded', 'false').click().should('have.attr', 'aria-expanded', 'true');
      rows().eq(0).find('.trade-row-detail').should('be.visible').and('contain', 'Komisyon').and('contain', '2,00 ₺');
      rows().eq(0).contains('button', 'Düzenle').should('be.visible');
      rows().eq(0).contains('button', 'Sil').should('be.visible');
      // keyboard opens a row, and rows open independently
      rows().eq(1).find('.trade-row-main').focus();
      press('Enter', 'Enter', 13, '\r');
      rows().eq(1).find('.trade-row-main').should('have.attr', 'aria-expanded', 'true');
      press(' ', 'Space', 32, ' ');
      rows().eq(1).find('.trade-row-main').should('have.attr', 'aria-expanded', 'false');
      press(' ', 'Space', 32, ' ');
      rows().eq(1).find('.trade-row-main').should('have.attr', 'aria-expanded', 'true');
      rows().eq(0).find('.trade-row-main').should('have.attr', 'aria-expanded', 'true');
      rows().eq(1).find('.trade-row-detail').should('contain', '10,00 ₺');
      rows().eq(0).find('.trade-row-main').click().should('have.attr', 'aria-expanded', 'false');
      rows().eq(0).find('.trade-row-detail').should('not.be.visible');

      const search = SEARCH;
      cy.get(`${TX} .tx-summary`).should('have.text', '3 işlem · gerçekleşen toplam K/Z: +74,00 ₺');
      cy.get(search).type(' ase');
      rows().should('have.length', 1).and('contain', 'ASELS');
      // the count follows the filter, the realised total stays the whole ledger's and says so
      cy.get(`${TX} .tx-summary`).should('have.text', '1 işlem · tüm işlemlerde K/Z: +74,00 ₺');
      cy.get(search).clear().type('sasa');
      rows().should('not.exist');
      cy.contains('.tx-empty', '“SASA” ile eşleşen işlem yok.').should('be.visible');
      cy.get(`${TX} .tx-summary`).should('have.text', '0 işlem · tüm işlemlerde K/Z: +74,00 ₺');
      cy.contains('button', 'Filtreyi temizle').click();
      cy.get(search).should('have.value', '').and('have.focus');
      rows().should('have.length', 3);
      cy.get(`${TX} .tx-summary`).should('have.text', '3 işlem · gerçekleşen toplam K/Z: +74,00 ₺');
      rows().eq(0).find('.trade-row-main').invoke('attr', 'id').then(id => {
        rows().eq(0).find('.trade-row-buttons button').should('have.length', 2).each($button => { expect($button.attr('aria-describedby')).to.eq(id); });
      });

      rows().eq(0).find('.trade-row-main').click();
      rows().eq(0).contains('button', 'Düzenle').click();
      cy.location('pathname').should('match', /^\/edit\//);
      cy.get('form select').should('have.value', 'sell');
      cy.get('input[type="number"]').eq(1).should('have.value', '120');
    });

    it('deletes only after confirmation and explains a refused delete inside the row', () => {
      seed(THREE);
      cy.viewport(390, 844);
      visit('/transactions');
      rows().should('have.length', 3);
      rows().eq(2).find('.trade-row-main').click();
      rows().eq(2).contains('button', 'Sil').click();
      answerDelete('İptal');
      rows().should('have.length', 3);
      saved().should('have.length', 3);

      rows().eq(2).contains('button', 'Sil').click();
      answerDelete('Sil');
      rows().should('have.length', 2).and('not.contain', 'ASELS');
      cy.get('ion-toast.tx-toast').shadow().find('.toast-wrapper').should('contain', 'İşlem silindi ve portföy yeniden hesaplandı.').should($toast => {
        const box = $toast[0].getBoundingClientRect();
        expect(box.left, 'bildirim sol boşluğu').to.be.at.least(16);
        expect(box.right, 'bildirim sağ boşluğu').to.be.at.most(390 - 16);
      });
      cy.get(`${TX} .tx-summary`).should('have.focus').and('contain', '2 işlem');
      saved().should('have.length', 2);

      // the buy cannot go while the later sale depends on it
      rows().eq(1).find('.trade-row-main').click();
      rows().eq(1).contains('button', 'Sil').click();
      answerDelete('Sil');
      rows().eq(1).find('[role=alert]').should('be.visible').and('contain', 'fazla satış')
        .should($alert => {
          const dock = $alert[0].ownerDocument.querySelector('.floating-tab-bar:not(.is-scroll-hidden)');
          if (dock) expect($alert[0].getBoundingClientRect().bottom, 'hata alt menünün üstünde').to.be.at.most(dock.getBoundingClientRect().top);
        });
      rows().should('have.length', 2);
      rows().eq(1).contains('button', 'Sil').should('be.enabled').and('have.focus');
      saved().should('have.length', 2);

      rows().eq(0).find('.trade-row-main').click();
      rows().eq(0).contains('button', 'Sil').click();
      answerDelete('Sil');
      rows().should('have.length', 1);
      rows().eq(0).find('[role=alert]').should('not.exist');
      rows().eq(0).contains('button', 'Sil').click();
      answerDelete('Sil');
      cy.contains('.tx-empty', 'Henüz işlem yok').should('be.visible');
      cy.get(`${TX} h1`).should('have.focus');
      saved().should('have.length', 0);
    });

    // Twelve newer rows push the refused one far below the fold.
    const LONG: Seed[] = [
      ['buy', '2026-01-05', 'THYAO', 10, 100, 0],
      ...Array.from({ length: 12 }, (_, i): Seed => ['buy', '2026-01-06', 'ASELS', 1, 10 + i, 0]),
      ['sell', '2026-01-07', 'THYAO', 4, 120, 0],
    ];
    const startRefusedDelete = () => {
      seed(LONG);
      cy.viewport(390, 844);
      visit('/transactions');
      rows().should('have.length', 14);
      const release = hold('DELETE', '**/api/transactions/*');
      rows().last().find('.trade-row-main').click();
      rows().last().contains('button', 'Sil').click();
      answerDelete('Sil');
      rows().last().contains('button', 'Siliniyor…').should('be.disabled');
      return release;
    };
    const refusedRowReadable = () => {
      rows().should('have.length', 14);
      rows().last().find('.trade-row-main').should('contain', 'THYAO').and('have.attr', 'aria-expanded', 'true');
      rows().last().find('[role=alert]').should('contain', 'fazla satış');
      cy.get(SEARCH).should('have.focus');
    };
    const scrollTop = () => cy.get(TX).then($content => $content[0].shadowRoot!.querySelector('.inner-scroll')!.scrollTop);

    it('shows the refusal in the row when the filter removed it meanwhile, without moving the page or the focus', () => {
      const release = startRefusedDelete();
      cy.get(SEARCH).type('ASE');
      rows().should('have.length', 12);
      cy.get(TX).then($content => { $content[0].shadowRoot!.querySelector('.inner-scroll')!.scrollTop = 0; });
      release();
      cy.get('button[aria-label="Yenile"]').should('be.enabled'); // the request is over while the row is gone
      scrollTop().should('eq', 0);
      cy.get(SEARCH).clear({ scrollBehavior: false });
      refusedRowReadable();
      cy.wait(500);
      scrollTop().should('eq', 0);
      saved().should('have.length', 14);
    });

    it('shows the refusal in the row when it was filtered away and back while the delete was still running', () => {
      const release = startRefusedDelete();
      cy.get(SEARCH).type('ASE');
      rows().should('have.length', 12);
      cy.get(SEARCH).clear();
      rows().should('have.length', 14);
      // the user has moved on to the search field: the refusal must not pull the page or the focus back to the row
      scrollTop().then(before => {
        release();
        cy.get('button[aria-label="Yenile"]').should('be.enabled');
        refusedRowReadable();
        cy.wait(500);
        scrollTop().should('eq', before);
        cy.get(SEARCH).should('have.focus');
      });
      rows().last().find('[role=alert]').then($alert => { $alert[0].scrollIntoView({ block: 'center' }); }).should('be.visible').and('contain', 'fazla satış');
      saved().should('have.length', 14);
    });

    describe('with a real finger', () => {
      /**
       * Touch events made by the browser itself (not synthetic pointer events), so Ionic's own edge gesture competes for them too.
       * Points are in the application's viewport. Yields how long the finger was down as the page saw it.
       */
      const finger = (points: (app: Window) => [number, number][]) => cy.window({ log: false }).then({ timeout: 30000 }, win => {
        const frame = window.top!.document.querySelector('iframe.aut-iframe')!.getBoundingClientRect();
        const scale = frame.width / win.innerWidth;
        const command = (name: string, params: object = {}) => (Cypress as unknown as { automation: (name: string, data: object) => Promise<unknown> }).automation('remote:debugger:protocol', { command: name, params });
        const touch = (type: string, point?: [number, number]) => command('Input.dispatchTouchEvent',
          { type, touchPoints: point ? [{ x: frame.left + point[0] * scale, y: frame.top + point[1] * scale }] : [] });
        const [first, ...rest] = points(win);
        (win.document.activeElement as HTMLElement | null)?.blur();
        let pressed = 0, held = Infinity;
        win.document.addEventListener('pointerdown', () => { pressed = Date.now(); }, { capture: true, once: true });
        win.document.addEventListener('pointerup', () => { held = Date.now() - pressed; }, { capture: true, once: true });
        const pause = () => new Promise(done => setTimeout(done, 16));
        return (async () => {
          // Without a screencast headless Electron draws about one frame a second after a page change, and touches arrive seconds late.
          await command('Page.startScreencast', { format: 'jpeg', quality: 1, maxWidth: 50, maxHeight: 50 });
          const sent = [touch('touchStart', first)];
          for (const point of rest) { await pause(); sent.push(touch('touchMove', point)); }
          await pause();
          sent.push(touch('touchEnd'));
          await Promise.all(sent);
          await new Promise(done => setTimeout(done, 100));
          await command('Page.stopScreencast');
          return held;
        })();
      });
      /** From the left edge across most of the screen, by default at the height of the page heading. */
      const edgeSwipe = (height = 150) => finger(() => Array.from({ length: 9 }, (_, step): [number, number] => [20 + 35 * step, height]));
      const fingerTap = (selector: string) => finger(app => {
        const box = app.document.querySelector(selector)!.getBoundingClientRect();
        return [[box.left + box.width / 2, box.top + box.height / 2]];
      });
      beforeEach(() => {
        devtools('Emulation.setDeviceMetricsOverride', { width: 1280, height: 1000, deviceScaleFactor: 1, mobile: false });
        devtools('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 });
        cy.intercept('GET', '**/api/portfolio/performance', { points: [], warnings: [] });
        cy.viewport(390, 844);
      });
      afterEach(() => {
        devtools('Emulation.setTouchEmulationEnabled', { enabled: false });
        devtools('Emulation.clearDeviceMetricsOverride');
      });
      const openImportFromPortfolioTab = () => {
        visit('/portfolio');
        cy.get('.home-content').should('be.visible');
        cy.get('ion-tab-button[tab="transactions"]').click();
        cy.get(TX).should('be.visible');
        settledAway('.home-content');
        openImport();
      };
      /** A second, unwanted "back" would arrive a moment after the first one. */
      const stays = (path: string) => {
        cy.location('pathname').should('eq', path);
        cy.wait(1000);
        cy.location('pathname').should('eq', path);
      };

      // Whether Ionic's own back swipe takes the gesture can differ from one page load to the next, hence the repeats.
      it('goes back exactly one page on an edge swipe from the import page', () => {
        const round = (number: number, attempt = 1) => {
          if (number > 6) return;
          openImportFromPortfolioTab();
          const reopened = number % 2 === 0;
          if (reopened) {
            cy.get('ion-tab-button[tab="portfolio"]').click();
            settledAway(CSV);
            cy.get('ion-tab-button[tab="transactions"]').click();
            onImport();
            settledAway('.home-content');
          }
          // The browser's own back swipe would go back a second time.
          cy.get('html').should('have.css', 'overscroll-behavior-x', 'none');
          // Lower down the page itself never sees the end of the swipe, so there only Ionic can answer it.
          edgeSwipe(reopened ? 420 : 150).then(held => {
            // A swipe the page saw as slower than the app accepts (900 ms) says nothing about the app: swipe again.
            if (held >= 900) {
              expect(attempt, `dokunma olayları art arda geç ulaştı (${held} ms)`).to.be.below(3);
              round(number, attempt + 1);
              return;
            }
            stays('/transactions');
            onTransactions();
            round(number + 1);
          });
        };
        round(1);
      });

      it('ignores an edge swipe and a tap on the back button while an import is running', () => {
        const backButton = `${CSV} ${BACK}`;
        for (let round = 0; round < 4; round++) {
          const release = hold('POST', '**/api/transactions/import');
          openImportFromPortfolioTab();
          pickFile(TWO_ROWS);
          confirmImport().click();
          cy.contains('button', 'Aktarılıyor…').should('be.disabled');
          edgeSwipe();
          stays('/transactions/import');
          fingerTap(backButton);
          stays('/transactions/import');
          release();
          cy.contains('[role=status]', 'Aktarım tamamlandı').should('be.visible');
          // the same tap does lead back once the import is over
          cy.get(backButton).should('not.have.class', 'button-disabled');
          fingerTap(backButton);
          onTransactions();
        }
      });
    });

    it('counts repeated rows the way the server skips them', () => {
      seed([['buy', '2026-01-05', 'THYAO', 10, 100, 0]]);
      visit('/transactions/import');
      const file = (copies: number) => HEADER + '\n2026-01-05;THYAO;alis;10;100;0'.repeat(copies);
      const importCopies = (copies: number, known: number, total: number) => {
        pickFile(file(copies));
        cy.contains(`${copies} geçerli işlem.`).should('contain', `${known} kayıt zaten mevcut; tekrar eklenmeyecek.`);
        confirmImport().click();
        cy.contains('[role=status]', 'Aktarım tamamlandı').should('be.visible');
        saved().should('have.length', total);
      };
      importCopies(2, 1, 2); // one saved, two in the file: exactly one is added
      importCopies(3, 2, 3);
      importCopies(1, 1, 3); // fewer in the file than saved: nothing is added
    });

    it('keeps new trade, performance, refresh and CSV export working', () => {
      cy.intercept('GET', '**/api/portfolio/performance', { points: [], warnings: [] });
      visit('/transactions');
      cy.contains('ion-button', 'CSV indir').should('have.class', 'button-disabled');
      seed(THREE);
      cy.get('button[aria-label="Yenile"]').click();
      rows().should('have.length', 3);
      const file = captureDownload();
      cy.contains('ion-button', 'CSV indir').should('not.have.class', 'button-disabled').click();
      cy.wrap(file).should('have.property', 'name', 'islem-gecmisi.csv');
      cy.then(() => file.blob!.text()).should('eq', `${HEADER}\n2026-01-05;ASELS;acilis;3;50;0\n2026-01-06;THYAO;alis;10;100;10\n2026-01-07;THYAO;satis;4;120;2`);
      cy.contains(`${TX} ion-button`, 'Performans').click();
      cy.location('pathname').should('eq', '/performance');
      cy.get(`.performance-content ${BACK}`).filter(':visible').click();
      onTransactions();
      cy.contains(`${TX} ion-button`, 'Yeni işlem').click();
      cy.location('pathname').should('eq', '/add');
      cy.get('input[list="trade-symbols"]').should('be.visible');
    });

    it('keeps the performance back button after a round trip to the import page', () => {
      cy.intercept('GET', '**/api/portfolio/performance', { points: [], warnings: [] });
      cy.viewport(390, 844);
      const fromPerformance = () => {
        visit('/portfolio');
        cy.contains('ion-button', 'Performans grafiği').click();
        cy.get('.performance-content').contains('ion-button', 'İşlem geçmişi').click();
        cy.get(`${TX} .performance-back`).should('be.visible');
        openImport();
      };
      const returned = () => {
        onTransactions();
        cy.get(`${TX} .performance-back`).should('be.visible');
      };
      fromPerformance();
      cy.get(`${CSV} ${BACK}`).click();
      returned();
      cy.get(`${TX} .performance-back`).click();
      cy.location('pathname').should('eq', '/performance');

      fromPerformance();
      swipeRight(`${CSV} .tx-head`);
      returned();
      swipeRight(`${TX} .tx-head`);
      cy.location('pathname').should('eq', '/performance');

      fromPerformance();
      pickFile(TWO_ROWS);
      confirmImport().click();
      cy.contains('button', 'İşlemleri gör').click();
      returned();
      rows().should('have.length', 2);
      cy.get(`${TX} .performance-back`).click();
      cy.location('pathname').should('eq', '/performance');
    });

    it('offers a template that imports as it is, and cancels a preview without saving', () => {
      visit('/transactions/import');
      const file = captureDownload();
      cy.contains('ion-button', 'Örnek şablonu indir').click();
      cy.wrap(file).should('have.property', 'name', 'islem-sablonu.csv');
      cy.then(() => file.blob!.text()).then(template => {
        expect(template).to.eq(`${HEADER}\n2026-01-05;THYAO;alis;10;250,50;2,50\n2026-01-06;THYAO;satis;4;270;1\n`);
        pickFile(template, 'sablon.csv');
      });
      previewRows().should('have.length', 2);
      previewRows().eq(0).should('contain', '10 adet × 250,50 ₺').and('contain', '2.505,00 ₺').and('contain', 'Komisyon').and('contain', '2,50 ₺');
      previewRows().find('button').should('not.exist');
      cy.get('.csv-file-title').should('have.text', 'sablon.csv');
      // emptied so that a corrected file with the same name raises a change event again
      cy.get(`${CSV} input[type=file]`).should('have.value', '');
      cy.contains('button', 'İptal').click();
      previewRows().should('not.exist');
      cy.get('.csv-file-title').should('have.text', 'CSV dosyası seç');
      cy.get(`${CSV} input[type=file]`).should('have.focus');
      cy.contains('h2', 'Dosyayı hazırlarken').should('be.visible');
      saved().should('have.length', 0);
      // drag and drop, comma separated with a byte order mark
      cy.get(`${CSV} input[type=file]`).selectFile({ contents: Cypress.Buffer.from(`\uFEFF${HEADER.replace(/;/g, ',')}\r\n2026-01-05,THYAO,alis,1,10,0\r\n`), fileName: 'surukle.csv' }, { action: 'drag-drop' });
      previewRows().should('have.length', 1);
      confirmImport().click();
      cy.contains('[role=status]', 'Aktarım tamamlandı').should('be.visible');
      saved().should('have.length', 1);
    });

    it('rejects oversized, malformed and partly invalid files without saving anything', () => {
      visit('/transactions/import');
      const valid = `${HEADER}\n2026-01-05;THYAO;alis;1;10;0\n`;
      const alert = (text: string) => {
        cy.contains(`${CSV} [role=alert]`, text).should('be.visible').and('contain', 'Hiçbir satır kaydedilmedi.');
        previewRows().should('not.exist');
      };
      pickFile(valid + '\n'.repeat(1024 * 1024 - valid.length)); // exactly 1 MB is allowed
      previewRows().should('have.length', 1);
      pickFile(valid + '\n'.repeat(1024 * 1024 - valid.length + 1));
      alert('Dosya 1 MB sınırını aşıyor.');
      pickFile('tarih;sembol\n2026-01-05;THYAO');
      alert('Başlık şu sırada olmalı');
      pickFile('\n');
      alert('Başlık şu sırada olmalı');
      pickFile(HEADER);
      alert('Dosyada işlem bulunamadı.');
      pickFile(`${HEADER}\n"2026-01-05;THYAO;alis;1;10;0`);
      alert('kapatılmamış tırnak');
      pickFile(HEADER + '\n2026-01-05;THYAO;alis;1;10;0'.repeat(2001));
      alert('en fazla 2000 işlem');

      const bad = ['2099-01-01;THYAO;alis;1;10;0', '2026-02-30;THYAO;alis;1;10;0', '2026-01-05;T;alis;1;10;0', '2026-01-05;THYAO;al;1;10;0', '2026-01-05;THYAO;alis;0;10;0', '2026-01-05;THYAO;alis;1.250,5;10;0', '2026-01-05;THYAO;alis;1;-10;0'];
      pickFile(`${valid}${bad.join('\n')}`);
      cy.contains(`${CSV} [role=alert]`, 'Hiçbir satır kaydedilmedi.').should('be.visible');
      cy.get(`${CSV} [role=alert] li`).filter(':visible').should('have.length', 5).first().should('contain', 'Satır 3:');
      cy.contains('summary', '2 hatayı daha göster').click();
      cy.get(`${CSV} [role=alert] li`).filter(':visible').should('have.length', 7).last().should('contain', 'Satır 9:');
      cy.get(`${CSV} [role=alert] summary`).should('have.text', 'Diğer hataları gizle').find('ion-icon').should('be.visible');
      expectTouchSized(`${CSV} [role=alert] summary`);
      cy.get(`${CSV} [role=alert] summary`).click().should('have.text', '2 hatayı daha göster');
      cy.get(`${CSV} [role=alert] li`).filter(':visible').should('have.length', 5);
      previewRows().should('have.length', 1);
      confirmImport().should('be.disabled').click({ force: true });
      cy.contains('h2', 'Dosyayı hazırlarken').should('exist');
      cy.contains('Aktarım tamamlandı').should('not.exist');
      saved().should('have.length', 0);
      pickFile(valid, 'duzeltilmis.csv');
      cy.get(`${CSV} [role=alert]`).should('not.exist');
      confirmImport().should('be.enabled');
    });

    it('keeps the preview on server and network errors and locks the page while importing', () => {
      let server: 'error' | 'offline' | 'slow' = 'error';
      let release: () => void = () => {};
      const held = new Promise<void>(done => { release = done; });
      cy.intercept('POST', '**/api/transactions/import', request => {
        if (server === 'error') request.reply({ statusCode: 500, body: { error: 'Sunucu şu an yazamıyor.' } });
        else if (server === 'offline') request.reply({ forceNetworkError: true });
        else return held;
      });
      visit('/transactions/import');
      pickFile(TWO_ROWS);
      confirmImport().click();
      cy.contains(`${CSV} [role=alert]`, 'Sunucu şu an yazamıyor.').should('be.visible').and('not.contain', 'Hiçbir satır');
      previewRows().should('have.length', 2).then(() => { server = 'offline'; });
      confirmImport().should('be.enabled').click();
      cy.contains(`${CSV} [role=alert]`, 'Sunucuya ulaşılamadı.').should('be.visible');
      previewRows().should('have.length', 2);
      saved().should('have.length', 0).then(() => { server = 'slow'; });
      confirmImport().click();
      cy.contains('button', 'Aktarılıyor…').should('be.disabled');
      cy.contains('button', 'İptal').should('be.disabled');
      cy.get(`${CSV} input[type=file]`).should('be.disabled');
      // leaving now would unmount the page and lose the result
      cy.get(`${CSV} ${BACK}`).should('have.class', 'button-disabled').and('have.css', 'pointer-events', 'none')
        .then($button => { expect($button[0].shadowRoot!.querySelector('button')!.disabled, 'klavyeyle de basılamaz').to.equal(true); });
      swipeRight(`${CSV} .tx-head`);
      cy.wait(1000); // time enough for a navigation that must not happen
      onImport();
      cy.then(() => release());
      cy.contains('[role=status]', 'Aktarım tamamlandı').should('be.visible');
      cy.get(`${CSV} [role=alert]`).should('not.exist');
      saved().should('have.length', 2);
      cy.get(`${CSV} ${BACK}`).should('not.have.class', 'button-disabled').click();
      onTransactions();
      rows().should('have.length', 2);
    });

    it('does not allow an import while the saved ledger cannot be loaded', () => {
      let down = true;
      cy.intercept('GET', '**/api/portfolio', request => { if (down) request.reply({ statusCode: 500, body: { error: 'yok' } }); });
      visit('/transactions/import');
      cy.contains(`${CSV} [role=alert]`, 'Kayıtlı işlemlerin yüklenemedi.').should('be.visible');
      pickFile(TWO_ROWS);
      previewRows().should('have.length', 2);
      cy.contains(`${CSV} [role=alert]`, 'Kayıtlı işlemlerin yüklenemedi.').should('exist');
      confirmImport().should('be.disabled').then(() => { down = false; });
      cy.contains('button', 'Tekrar dene').click();
      cy.get(`${CSV} [role=alert]`).should('not.exist');
      confirmImport().should('be.enabled');
    });

    it('reports a failed ledger load and keeps the last list when a refresh fails', () => {
      seed(THREE);
      let down = true;
      cy.intercept('GET', '**/api/portfolio', request => { if (down) request.reply({ statusCode: 500, body: { error: 'Veritabanı meşgul.' } }); });
      visit('/transactions');
      cy.contains(`${TX} [role=alert]`, 'Veritabanı meşgul.').should('be.visible').and('not.contain', 'son başarılı');
      cy.get(`${TX} input[type=search]`).should('not.exist');
      rows().should('not.exist').then(() => { down = false; });
      cy.contains('button', 'Tekrar dene').click();
      rows().should('have.length', 3).then(() => { down = true; });
      cy.get(`${TX} [role=alert]`).should('not.exist');
      cy.get('button[aria-label="Yenile"]').click();
      cy.contains(`${TX} [role=alert]`, 'Gösterilen bilgiler son başarılı yüklemeden kalmış olabilir.').should('be.visible');
      rows().should('have.length', 3);
    });

    it('previews and imports a full 2000-row file with the confirm button reachable at once', () => {
      const lines = Array.from({ length: 2000 }, (_, i) => `2026-01-05;THYAO;alis;1;${i + 1};0`);
      cy.viewport(390, 844);
      visit('/transactions/import');
      pickFile(`${HEADER}\n${lines.join('\n')}`);
      previewRows().should('have.length', 2000);
      confirmImport().should($button => {
        const dock = $button[0].ownerDocument.querySelector('.floating-tab-bar')!;
        expect($button[0].getBoundingClientRect().bottom, 'kaydırmadan görünür').to.be.at.most(dock.getBoundingClientRect().top);
      });
      confirmImport().click();
      cy.contains('[role=status]', 'Aktarım tamamlandı', { timeout: 30000 }).should('be.visible');
      saved().should('have.length', 2000);
      cy.contains('button', 'İşlemleri gör').click();
      cy.get(`${TX} .tx-summary`, { timeout: 30000 }).should('contain', '2000 işlem');
    });

    it('shows the first trade above the dock, spaces the search and keeps touch targets on a phone', () => {
      seed(THREE);
      cy.intercept('GET', '**/api/portfolio/performance', { points: [], warnings: [] });
      cy.viewport(390, 844);
      visit('/portfolio');
      cy.contains('ion-button', 'Performans grafiği').click();
      cy.get('.performance-content').contains('ion-button', 'İşlem geçmişi').click();
      cy.get(`${TX} .performance-back`).should('be.visible'); // the tallest variant of the screen
      rows().first().should($row => {
        const box = $row[0].getBoundingClientRect();
        const dock = $row[0].ownerDocument.querySelector('.floating-tab-bar')!.getBoundingClientRect();
        expect(box.top, 'satır üstü').to.be.at.least(0);
        expect(box.bottom, 'satır alt menünün üstünde').to.be.at.most(dock.top);
      });
      cy.get(`${TX} .tx-summary`).should($summary => {
        const search = $summary[0].ownerDocument.querySelector('.tx-search input')!.getBoundingClientRect();
        expect($summary[0].getBoundingClientRect().top - search.bottom, 'arama ile özet arası').to.be.at.least(12);
      });
      ['.performance-back', '.tx-refresh', 'ion-button.tx-btn', 'ion-button.tx-link', '.tx-search input', '.trade-row-main'].forEach(selector => expectTouchSized(`${TX} ${selector}`));
      rows().first().find('.trade-row-main').click();
      rows().first().find('.trade-row-detail').should('be.visible');
      expectTouchSized(`${TX} .trade-row-detail.is-open button`);
      openImport();
      ['.performance-back', '.csv-file', 'ion-button.tx-link'].forEach(selector => expectTouchSized(`${CSV} ${selector}`));
      pickFile(TWO_ROWS);
      expectTouchSized(`${CSV} .csv-actions button`);
      confirmImport().click();
      expectTouchSized(`${CSV} [role=status] button`);
    });

    [360, 390].forEach(width => {
      it(`fits large amounts on both screens without sideways scrolling at ${width}px`, () => {
        // amounts up to about 100 million lira per trade, fee and profit above one million
        const big: Seed[] = [
          ['buy', '2026-01-05', 'ASELS', 1, 1, 0],
          ['sell', '2026-01-06', 'ASELS', 1, 1234568.89, 0], // +1.234.567,89 ₺
          ['buy', '2026-01-07', 'THYAO', 1250.5, 1250.5, 1234567.89],
          ['opening', '2026-01-08', 'ISCTRKL', 9999.9999, 9999.99, 0],
        ];
        seed(big);
        phoneScrollbars(true);
        cy.viewport(width, 844);
        visit('/transactions');
        rows().should('have.length', 4);
        cy.get(`${TX} .tx-summary`).should('contain', '+1.234.567,89 ₺');
        cy.contains(`${TX} .trade-row`, '1.250,5 adet × 1.250,50 ₺').should('exist');
        expectFits(TX);
        cy.get(`${TX} .trade-row-main`).each($button => { cy.wrap($button).click(); });
        cy.get(`${TX} .trade-row-detail.is-open`).should('have.length', 4);
        expectFits(TX);
        openImport();
        expectFits(CSV);
        const csv = [HEADER, ...big.map(([type, date, symbol, quantity, price, fee]) => [date, symbol, { buy: 'alis', sell: 'satis', opening: 'acilis' }[type], quantity, price, fee].join(';'))].join('\n');
        pickFile(csv, `${'cok-uzun-dosya-adi'.repeat(8)}.csv`);
        previewRows().should('have.length', 4);
        cy.contains('4 kayıt zaten mevcut').should('be.visible');
        expectFits(CSV);
        pickFile(`${csv}\n${'X'.repeat(300)}`);
        cy.get(`${CSV} [role=alert]`).should('be.visible');
        expectFits(CSV);
        cy.intercept({ method: 'POST', url: '**/api/transactions/import', times: 1 }, { statusCode: 500, body: { error: 'x'.repeat(200) } });
        pickFile(csv);
        confirmImport().click();
        cy.contains(`${CSV} [role=alert]`, 'xxxx').should('be.visible');
        expectFits(CSV);
        confirmImport().click();
        cy.contains('[role=status]', 'Aktarım tamamlandı').should('be.visible');
        expectFits(CSV);
        phoneScrollbars(false);
      });
    });

    (['light', 'dark'] as const).forEach(theme => {
      it(`records phone screenshots of both screens in the ${theme} theme`, () => {
        cy.intercept('GET', '**/api/portfolio/performance', { points: [], warnings: [] });
        devtools('Emulation.setDeviceMetricsOverride', { width: 1280, height: 1000, deviceScaleFactor: 1, mobile: false });
        phoneScrollbars(true);
        cy.viewport(390, 844);
        visit('/transactions', theme);
        cy.get('html').should(theme === 'dark' ? 'have.class' : 'not.have.class', 'ion-palette-dark');
        cy.contains('.tx-empty', 'Henüz işlem yok').should('be.visible');
        shot(`tx-bos-${theme}`);
        openImport();
        shot(`csv-bos-${theme}`);
        pickFile(`${HEADER}\n2026-01-05;THYAO;alis;10;250,50;2,50\n2099-01-01;THYAO;alis;1;1;0\nbozuk`, 'hatali.csv');
        cy.get(`${CSV} [role=alert]`).should('be.visible');
        shot(`csv-hata-${theme}`);
        pickFile(`${HEADER}\n2026-01-05;ASELS;acilis;3;50;0\n2026-01-06;THYAO;alis;1250,5;1250,50;10\n2026-01-07;THYAO;satis;4;1300;2\n2026-01-08;SASA;alis;100;4,25;0`, 'islemler.csv');
        previewRows().should('have.length', 4);
        shot(`csv-onizleme-${theme}`);
        confirmImport().click();
        cy.contains('[role=status]', 'Aktarım tamamlandı').should('be.visible');
        shot(`csv-basari-${theme}`);
        cy.contains('button', 'İşlemleri gör').click();
        onTransactions();
        rows().should('have.length', 4);
        shot(`tx-dolu-${theme}`);
        rows().eq(1).find('.trade-row-main').click();
        shot(`tx-satir-acik-${theme}`);
        cy.viewport(360, 844);
        shot(`tx-360-${theme}`);
        cy.viewport(390, 844);
        // screens this change must leave alone
        visit('/portfolio', theme);
        cy.get('.home-row').should('have.length', 3);
        shot(`degismemeli-portfoy-${theme}`);
        visit('/performance', theme);
        cy.get('.performance-content').should('be.visible');
        shot(`degismemeli-performans-${theme}`);
        visit('/add', theme);
        cy.get('input[list="trade-symbols"]').should('be.visible');
        shot(`degismemeli-yeni-islem-${theme}`);
        phoneScrollbars(false);
        devtools('Emulation.clearDeviceMetricsOverride');
      });
    });
  });

  describe('the slide between the bottom menu tabs', () => {
    type Tab = 'portfolio' | 'watchlist' | 'transactions' | 'settings';
    type Motion = { target: Element; frames: ComputedKeyframe[]; duration: number; animation: Animation };
    /** Something only that tab's first page has. */
    const MARK: Record<Tab, string> = { portfolio: '.home-content', watchlist: '.tab-heading-actions', transactions: TX, settings: '.settings-content' };
    let motions: Motion[] = [];
    let whenPageMoves: ((animation: Animation) => void) | undefined;
    const reducedMotion = (value: 'reduce' | 'no-preference') =>
      devtools('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value }] });

    beforeEach(() => {
      motions = [];
      whenPageMoves = undefined;
      reducedMotion('no-preference'); // whatever the computer running the tests is set to
      cy.viewport(390, 844);
      // Every animation started by script is noted down, and still runs as it would.
      cy.on('window:before:load', win => {
        const animate = win.Element.prototype.animate;
        win.Element.prototype.animate = function (this: Element, ...args: Parameters<Element['animate']>) {
          const animation = animate.apply(this, args);
          const effect = animation.effect as KeyframeEffect;
          motions.push({ target: this, frames: effect.getKeyframes(), duration: Number(effect.getComputedTiming().endTime), animation });
          if (this.classList.contains('ion-page')) whenPageMoves?.(animation);
          return animation;
        };
      });
    });
    afterEach(() => {
      devtools('Emulation.setEmulatedMedia', { features: [] });
      phoneScrollbars(false);
    });

    const tabButton = (tab: Tab | 'add') => cy.get(`ion-tab-button[tab="${tab}"]`);
    const allPages = (doc: Document) => Array.from(doc.querySelectorAll<HTMLElement>('ion-tabs ion-router-outlet > .ion-page'));
    /** What the user can see: Ionic hides the page that was left once it has finished with it. */
    const shownPages = (doc: Document) => allPages(doc).filter(page => !page.classList.contains('ion-page-hidden'));
    const pageMotions = () => motions.filter(motion => motion.target.classList.contains('ion-page'));
    /** How far to the side a page starts, in pixels. Ionic's own forward and back transitions move in percentages. */
    const startShift = (motion: Motion) => Number(/^translateX\((-?[\d.]+)px\)$/.exec(String(motion.frames[0].transform))?.[1] ?? 0);
    const slides = () => pageMotions().filter(motion => startShift(motion) !== 0);
    const forgetMotions = () => cy.then(() => { motions = []; });

    /** The tab's page is the only one shown, and no page is left see-through, shifted or still animating. */
    const resting = (tab: Tab) => {
      cy.location('pathname').should('eq', `/${tab}`);
      tabButton(tab).should('have.class', 'tab-selected');
      cy.document().should(doc => {
        const shown = shownPages(doc);
        expect(shown, 'görünen sayfa').to.have.length(1);
        expect(shown[0].querySelector(MARK[tab]), `${tab} sayfası görünüyor`).not.to.equal(null);
        const style = doc.defaultView!.getComputedStyle(shown[0]);
        expect([style.transform, style.opacity], 'sayfa yerinde ve opak').to.deep.equal(['none', '1']);
        allPages(doc).forEach(page => {
          expect(page.getAnimations(), 'süren animasyon').to.have.length(0);
          expect([page.style.transform, page.style.opacity], 'kalan satır içi stil').to.deep.equal(['', '']);
        });
      });
    };
    /** Exactly one short slide-and-fade, on the page that comes in, from the side of the pressed button. */
    const slideTo = (tab: Tab, side: 1 | -1) => {
      forgetMotions();
      tabButton(tab).click();
      resting(tab);
      cy.document().then(doc => {
        expect(pageMotions(), `${tab}: sayfa animasyonu sayısı`).to.have.length(1);
        const [motion] = pageMotions();
        expect(motion.target, 'giren sayfada').to.equal(shownPages(doc)[0]);
        expect(motion.animation.playState, 'yarıda kesilmedi').to.equal('finished');
        expect(motion.duration, 'süre (ms)').to.be.greaterThan(0).and.at.most(220);
        expect(Math.sign(startShift(motion)), `${tab}: yön`).to.equal(side);
        expect(Math.abs(startShift(motion)), 'kayma (px)').to.be.at.most(16);
        const first = motion.frames[0], last = motion.frames[motion.frames.length - 1];
        expect([first.opacity, last.opacity, last.transform]).to.deep.equal(['0', '1', 'none']);
        const icons = motions.filter(other => other.target.tagName === 'ION-ICON');
        expect(icons.map(icon => icon.target.closest('ion-tab-button')?.getAttribute('tab')), 'basılan simge').to.deep.equal([tab]);
        expect(icons[0].duration, 'simge süresi (ms)').to.be.at.most(220);
      });
    };

    it('slides every tab switch in from the side of the pressed button and leaves nothing behind', () => {
      visit('/portfolio');
      resting('portfolio');
      cy.then(() => expect(slides(), 'ilk açılışta kayma yok').to.have.length(0));
      // all twelve ways of going from one of the four tabs to another
      const route: [Tab, 1 | -1][] = [['watchlist', 1], ['portfolio', -1], ['transactions', 1], ['portfolio', -1], ['settings', 1], ['watchlist', -1],
        ['transactions', 1], ['watchlist', -1], ['settings', 1], ['transactions', -1], ['settings', 1], ['portfolio', -1]];
      route.forEach(([tab, side]) => slideTo(tab, side));
    });

    it('does not slide for "+", pages inside a tab, the selected button or reduced motion', () => {
      cy.intercept('GET', '**/api/portfolio/performance', { points: [], warnings: [] });
      seed([['buy', '2026-01-05', 'THYAO', 10, 100, 0]]);
      visit('/portfolio');
      cy.get('.home-row').should('be.visible');
      resting('portfolio');
      /** Does something, waits until it has arrived, and expects no page to have slid. */
      const still = (what: string, act: () => unknown, arrived: () => unknown) => {
        forgetMotions();
        act();
        arrived();
        cy.then(() => expect(slides(), what).to.have.length(0));
      };
      const onlyShown = (path: string, selector: string) => () => {
        cy.location('pathname').should('eq', path);
        cy.document().should(doc => {
          const shown = shownPages(doc);
          expect(shown, 'görünen sayfa').to.have.length(1);
          expect(shown[0].querySelector(selector), selector).not.to.equal(null);
        });
      };

      forgetMotions();
      tabButton('portfolio').click();
      cy.wait(300); // nothing to wait for: the press must not start anything
      cy.then(() => expect(motions, 'seçili sekmeye basınca hiç animasyon yok').to.have.length(0));
      resting('portfolio');

      still('"+" açılışı', () => tabButton('add').click(), onlyShown('/add', 'input[list="trade-symbols"]'));
      still('"+" çıkışı, aynı sekmeye', () => tabButton('portfolio').click(), () => resting('portfolio'));
      still('"+" açılışı', () => tabButton('add').click(), onlyShown('/add', 'input[list="trade-symbols"]'));
      still('"+" çıkışı, başka sekmeye', () => tabButton('settings').click(), () => resting('settings'));
      slideTo('portfolio', -1);

      const openStock = () => cy.get('.home-row').click();
      still('hisse detayına giriş', openStock, onlyShown('/stock/THYAO', '.sd-price-card'));
      still('hisse detayından geri', () => cy.get('.ion-page:not(.ion-page-hidden) ion-toolbar ion-buttons[slot="start"] ion-button').click(), () => resting('portfolio'));
      still('hisse detayına giriş', openStock, onlyShown('/stock/THYAO', '.sd-price-card'));
      slideTo('watchlist', 1); // from the stock page the tab that led there counts as the one being left

      slideTo('transactions', 1);
      still('CSV sayfasına giriş', () => openImport(), () => onImport());
      still('CSV sayfasından geri düğmesi', () => cy.get(`${CSV} ${BACK}`).click(), onlyShown('/transactions', TX));
      still('CSV sayfasına giriş', () => openImport(), () => onImport());
      still('CSV sayfasından kaydırarak geri', () => swipeRight(`${CSV} .tx-head`), onlyShown('/transactions', TX));

      slideTo('portfolio', -1);
      still('Performans sayfasına giriş', () => cy.contains('ion-button', 'Performans grafiği').click(), onlyShown('/performance', '.performance-swipe-area'));
      still('Performans sayfasından geri', () => cy.get(`.performance-content ${BACK}`).filter(':visible').click(), () => resting('portfolio'));
      still('sayfa içindeki Ayarlar düğmesi', () => cy.get('.home-avatar').click(), () => resting('settings'));
      slideTo('portfolio', -1);

      // with reduced motion neither the page nor the icon moves, and the colour changes at once
      reducedMotion('reduce');
      (['watchlist', 'transactions', 'settings', 'portfolio'] as Tab[]).forEach(tab => {
        forgetMotions();
        tabButton(tab).click();
        resting(tab);
        cy.then(() => expect(motions, `azaltılmış hareket: ${tab}`).to.have.length(0));
      });
      tabButton('portfolio').should('have.css', 'transition-duration', '0s');
      // and the setting is followed again as soon as it is switched back, without a reload
      reducedMotion('no-preference');
      tabButton('portfolio').should('have.css', 'transition-duration', '0.18s');
      slideTo('settings', 1);
    });

    it('lands on the last pressed tab when the buttons are pressed in quick succession', () => {
      visit('/portfolio');
      resting('portfolio');
      // every page once, so that the quick presses meet pages that exist as well as the speed of the app itself
      slideTo('watchlist', 1);
      slideTo('portfolio', -1);
      const burst = (gap: number, tabs: Tab[]) => {
        cy.window().then(win => new Cypress.Promise<void>(done => {
          tabs.forEach((tab, index) => win.setTimeout(() => {
            const button = win.document.querySelector<HTMLElement>(`ion-tab-button[tab="${tab}"]`)!;
            button.dispatchEvent(new win.PointerEvent('pointerdown', { bubbles: true, composed: true }));
            button.click();
            if (index === tabs.length - 1) done();
          }, index * gap));
        }));
        cy.wait(600); // nothing to wait for: the screen must not change again once the presses are over
        resting(tabs[tabs.length - 1]);
      };
      burst(60, ['watchlist', 'transactions', 'settings', 'watchlist', 'transactions']);
      slideTo('settings', 1); // the next ordinary switch still knows where it comes from
      burst(60, ['portfolio', 'transactions', 'watchlist', 'settings', 'portfolio']);
      slideTo('watchlist', 1);
      burst(150, ['transactions', 'settings', 'portfolio', 'transactions', 'settings']);
      slideTo('transactions', -1);
      burst(150, ['watchlist', 'settings', 'transactions', 'portfolio']);
      slideTo('settings', 1);
    });

    it('can be used while the page slides in, keeps the scroll position and never scrolls sideways', () => {
      seed([['buy', '2026-01-05', 'THYAO', 10, 100, 0], ...Array.from({ length: 13 }, (_, i): Seed => ['buy', '2026-01-06', 'ASELS', 1, 10 + i, 0])]);
      phoneScrollbars(true);
      visit('/transactions');
      rows().should('have.length', 14);
      resting('transactions');
      const scroller = (doc: Document, content: string) => doc.querySelector(content)!.shadowRoot!.querySelector<HTMLElement>('.inner-scroll')!;
      const scrollTo = (top: number) => cy.get(TX).then(async content => { await (content[0] as HTMLIonContentElement).scrollToPoint(0, top, 0); });

      [360, 390].forEach(width => {
        cy.viewport(width, 844);
        // down until the menu hides, then up a little so that it comes back while the list stays scrolled
        scrollTo(0);
        scrollTo(400);
        cy.get('.floating-tab-bar').should('have.class', 'is-scroll-hidden');
        scrollTo(360);
        cy.get('.floating-tab-bar').should('not.have.class', 'is-scroll-hidden').and('be.visible');
        cy.document().should(doc => expect(scroller(doc, TX).scrollTop).to.equal(360));

        /** Switches tabs with the slide held at its first frame, and looks at the screen as it is at that moment. */
        const sideways = (page: HTMLElement) => page.querySelector('ion-content')!.shadowRoot!.querySelector<HTMLElement>('.inner-scroll')!;
        const held = (tab: Tab, during: (doc: Document, page: HTMLElement) => void = () => {}) => {
          let animation: Animation | undefined;
          let heldWidth = 0;
          cy.then(() => {
            motions = [];
            whenPageMoves = started => { animation = started; started.pause(); started.currentTime = 0; };
          });
          tabButton(tab).click();
          cy.document().should(doc => {
            const shown = shownPages(doc);
            expect(shown, 'görünen sayfa').to.have.length(1);
            expect(shown[0].querySelector(MARK[tab]), `${tab} sayfası`).not.to.equal(null);
            expect(animation?.playState, 'geçişin ortasında').to.equal('paused');
          });
          cy.document().then(doc => {
            const page = shownPages(doc)[0];
            const view = doc.defaultView!;
            expect(view.getComputedStyle(page).transform, 'sayfa henüz yerinde değil').not.to.equal('none');
            expect(doc.documentElement.scrollWidth, `${width}px belge genişliği`).to.be.at.most(width);
            expect(doc.body.scrollWidth, `${width}px gövde genişliği`).to.be.at.most(width);
            for (let element = page.parentElement; element; element = element.parentElement) {
              if (['auto', 'scroll'].includes(view.getComputedStyle(element).overflowX)) expect(element.scrollWidth, `${element.tagName} yatay kaydırma`).to.be.at.most(element.clientWidth);
            }
            heldWidth = sideways(page).scrollWidth;
            during(doc, page);
          });
          cy.then(() => { whenPageMoves = undefined; animation!.play(); });
          resting(tab);
          // Compared with the same page at rest, so that only what the slide itself adds counts.
          cy.document().should(doc => expect(heldWidth, `${width}px ${tab}: geçişin eklediği yatay kaydırma yok`).to.be.at.most(sideways(shownPages(doc)[0]).scrollWidth));
        };

        // moving left in the menu, then right: the page starts once on each side of its place
        held('watchlist', (doc, page) => {
          // what a finger would hit in the middle of the button, while the page is still on its way in
          const button = page.querySelector<HTMLElement>('.tab-heading-actions ion-button')!;
          const box = button.getBoundingClientRect();
          const hit = doc.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2) as HTMLElement;
          expect(button.contains(hit), 'düğme basılabilir').to.equal(true);
          const open = () => page.querySelector('.watchlist-add-panel') !== null;
          const before = open();
          hit.click();
          cy.wrap(null).should(() => expect(open(), 'basış sayfayı değiştirdi').to.equal(!before));
        });
        held('settings');
        held('transactions', doc => expect(scroller(doc, TX).scrollTop, 'geçiş sırasında kaydırma konumu').to.equal(360));
        cy.document().should(doc => expect(scroller(doc, TX).scrollTop, 'sekmeye dönünce kaydırma konumu').to.equal(360));
        expectFits(TX);
      });
    });
  });

  describe('the address and the page on screen', () => {
    const PAGES = 'ion-tabs ion-router-outlet > .ion-page';
    const tab = (name: string) => cy.get(`ion-tab-button[tab="${name}"]`).click();
    /** The address names the only page that can be seen. */
    const onScreen = (path: string, content: string) => {
      cy.location('pathname').should('eq', path);
      cy.document().should(doc => {
        const shown = Array.from(doc.querySelectorAll(`${PAGES}:not(.ion-page-hidden)`));
        expect(shown, 'görünen sayfa').to.have.length(1);
        expect(shown[0].classList.contains('ion-page-invisible'), 'geçiş bitti').to.equal(false);
        expect(shown[0].querySelector(content), `${path} sayfası görünüyor`).not.to.equal(null);
      });
    };
    afterEach(() => { devtools('Emulation.setCPUThrottlingRate', { rate: 1 }); });

    it('stay the same page when going back or forward with the browser', () => {
      seed([['buy', '2026-01-05', 'THYAO', 10, 100, 0]]);
      cy.viewport(390, 844);
      visit('/settings');
      const still = { scrollBehavior: false } as const; // scrolling to the element first would hide the menu
      cy.contains('ion-item', 'Uygulama Ayarları').click(still);
      onScreen('/app-settings', '.app-settings-section');
      tab('transactions');
      onScreen('/transactions', TX);
      tab('settings');
      onScreen('/settings', '.settings-content');
      cy.go('back'); // Settings was opened from its tab, not from the page that once led there
      onScreen('/transactions', TX);
      cy.go('back');
      onScreen('/app-settings', '.app-settings-section');
      cy.go('back');
      onScreen('/settings', '.settings-content');

      tab('portfolio');
      onScreen('/portfolio', '.home-content');
      cy.get('.home-row').click(still);
      onScreen('/stock/THYAO', '.sd-price-card');
      cy.contains(`${PAGES}:not(.ion-page-hidden) ion-button`, 'İşlem geçmişi').click(still);
      onScreen('/transactions', TX);
      cy.go('back');
      onScreen('/stock/THYAO', '.sd-price-card');
      cy.go('forward');
      onScreen('/transactions', TX);

      // the import page, left and reopened from the menu
      openImport();
      tab('portfolio');
      onScreen('/portfolio', '.home-content');
      tab('transactions');
      onScreen('/transactions/import', CSV);
      cy.go('back');
      onScreen('/portfolio', '.home-content');
      tab('transactions'); // the tab remembers where it was left; pressing it again leads to its first page
      onScreen('/transactions/import', CSV);
      tab('transactions');
      onScreen('/transactions', TX);
    });

    it('stay the same page when the menu is pressed faster than a slow phone can follow', () => {
      cy.viewport(390, 844);
      [1, 2, 3].forEach(() => {
        visit('/portfolio');
        onScreen('/portfolio', '.home-content');
        devtools('Emulation.setCPUThrottlingRate', { rate: 6 });
        cy.window().then(win => new Cypress.Promise<void>(done => {
          const presses = ['watchlist', 'transactions', 'portfolio', 'transactions', 'settings'];
          presses.forEach((name, index) => win.setTimeout(() => {
            win.document.querySelector<HTMLElement>(`ion-tab-button[tab="${name}"]`)!.click();
            if (index === presses.length - 1) done();
          }, index * 60));
        }));
        onScreen('/settings', '.settings-content');
        cy.wait(1000); // nothing to wait for: the screen must not change again
        onScreen('/settings', '.settings-content');
        devtools('Emulation.setCPUThrottlingRate', { rate: 1 });
        tab('watchlist');
        onScreen('/watchlist', '.tab-heading-actions');
      });
    });
  });

  it('keeps a long e-mail address inside the settings card', () => {
    const email = `cok.uzun.bir.eposta.adresi.${Date.now()}@ornekposta.test`;
    cy.then(() => cy.request({ method: 'PUT', url: '/api/auth/profile', headers: { Authorization: `Bearer ${token}` }, body: { email, firstName: 'Test', lastName: 'Kullanıcı' } }));
    phoneScrollbars(true);
    visit('/settings');
    [320, 360, 390].forEach(width => {
      cy.viewport(width, 844);
      cy.contains('.settings-username', email).should('be.visible').and($email => {
        const card = $email.closest('.settings-profile-card')[0].getBoundingClientRect(), box = $email[0].getBoundingClientRect();
        expect(box.left, `${width}px: kartın solunda`).to.be.at.least(card.left);
        expect(box.right, `${width}px: kartın sağında`).to.be.at.most(card.right);
        expect($email[0].scrollWidth, `${width}px: kesik değil`).to.be.at.most($email[0].clientWidth);
        const scroller = $email.closest('ion-content')[0].shadowRoot!.querySelector<HTMLElement>('.inner-scroll')!;
        expect(scroller.scrollWidth, `${width}px: yatay kaydırma`).to.be.at.most(width);
      });
    });
    phoneScrollbars(false);
  });
});
