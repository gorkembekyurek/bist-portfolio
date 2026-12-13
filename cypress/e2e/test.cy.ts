/// <reference types="cypress" />
const active = () => cy.get('.ion-page').filter(':visible').last();

describe('Portfolio transaction workflows', () => {
  let token: string;
  beforeEach(() => {
    cy.viewport(1280, 1000);
    cy.request('POST', '/api/auth/register', { email: `e2e-${Date.now()}-${Math.random()}@example.test`, firstName: 'Test', lastName: 'Kullanıcı', password: 'TestPass123' }).then(response => { token = response.body.token; });
    cy.intercept('GET', '**/api/yahoo/**', { chart: { result: [{ meta: { regularMarketPrice: 120, previousClose: 100 } }] } });
  });
  function visit(path: string) {
    cy.visit(path, { onBeforeLoad(win) { win.localStorage.setItem('bist_auth_token', token); } });
  }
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
    cy.get('.ledger-table tbody tr').should('have.length', 1);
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
    cy.contains('caption', '90').then(elements => { elements[0].scrollIntoView({ block: 'center' }); }).should('be.visible');
    active().find('.ledger-table tbody tr').last().contains('button', 'Düzenle').click();
    cy.get('input[type="number"]').eq(1).should('have.value', '100').clear().type('90');
    cy.contains('button', 'Değişiklikleri kaydet').click();
    cy.contains('caption', '140').then(elements => { elements[0].scrollIntoView({ block: 'center' }); }).should('be.visible');
    visit('/portfolio');
    cy.contains('.holding-qty', '5').should('be.visible');
    cy.contains('.detail-value', '91,00').should('be.visible');
    cy.get('input[aria-label="Portföyde ara"]').type('ZZZ');
    cy.contains('Aramana uygun varlık bulunamadı.').should('be.visible');
    cy.get('input[aria-label="Portföyde ara"]').clear();
    cy.get('select[aria-label="Varlıkları sırala"]').select('symbol');
    cy.get('.holding-company').should('be.visible');
    cy.screenshot('portfolio-desktop', { capture: 'viewport' });
    cy.viewport(390, 844);
    cy.screenshot('portfolio-mobile', { capture: 'viewport' });
  });
  it('previews CSV, imports atomically and skips duplicate re-imports', () => {
    visit('/transactions');
    const csv = 'tarih;sembol;tur;adet;fiyat;komisyon\n2026-01-05;THYAO;alis;10;100;0\n2026-01-06;THYAO;satis;4;120;0';
    cy.get('input[type=file]').selectFile({ contents: Cypress.Buffer.from(csv), fileName: 'trades.csv', mimeType: 'text/csv' });
    cy.contains('caption', 'Aktarılacak').should('be.visible');
    cy.contains('button', 'Önizlemeyi onayla ve aktar').click();
    cy.contains('[role=status]', 'Aktarım tamamlandı').should('be.visible');
    cy.contains('caption', '2 işlem').then(elements => { elements[0].scrollIntoView({ block: 'center' }); }).should('be.visible');
    cy.get('input[type=file]').selectFile({ contents: Cypress.Buffer.from(csv), fileName: 'trades.csv' });
    cy.contains('button', 'Önizlemeyi onayla ve aktar').click();
    cy.contains('caption', '2 işlem').then(elements => { elements[0].scrollIntoView({ block: 'center' }); }).should('be.visible');
    const invalid = csv + '\n2026-01-07;THYAO;satis;100;120;0';
    cy.get('input[type=file]').selectFile({ contents: Cypress.Buffer.from(invalid), fileName: 'invalid.csv' });
    cy.contains('button', 'Önizlemeyi onayla ve aktar').click();
    cy.contains('[role=alert]', 'fazla satış').should('be.visible');
    cy.contains('caption', '2 işlem').then(elements => { elements[0].scrollIntoView({ block: 'center' }); }).should('be.visible');
    cy.viewport(1280, 850);
    cy.screenshot('transactions-desktop', { capture: 'viewport' });
  });
  it('shows performance gaps for missing prices and never displays a fake -100% loss', () => {
    cy.request({ method: 'POST', url: '/api/portfolio/transactions', headers: { Authorization: `Bearer ${token}` }, body: { symbol: 'THYAO', type: 'buy', date: '2026-01-05', quantity: 10, price: 100, fee: 0 } });
    cy.intercept('GET', '**/api/yahoo/**', { statusCode: 502, body: { error: 'unavailable' } });
    visit('/portfolio');
    cy.contains('Bazı varlıkların fiyatı alınamadı').should('be.visible');
    cy.get('.summary-pct').should('not.contain', '-100');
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
});
