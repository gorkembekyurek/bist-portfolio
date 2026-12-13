export interface SymbolEntry {
  code: string;
  name: string;
  ipoPrice?: number;
  category: SymbolCategory;
}

export type SymbolCategory = 'ipo_dynamic' | 'ipo2026' | 'ipo2025' | 'commodities' | 'popular';

export const CATEGORY_LABELS: Record<SymbolCategory, string> = {
  ipo_dynamic: 'Yeni Halka Arz',
  ipo2026: '2026 Halka Arz',
  ipo2025: '2025 Halka Arz',
  commodities: 'Emtia',
  popular: 'Popüler',
};

const tag = (list: Omit<SymbolEntry, 'category'>[], cat: SymbolCategory): SymbolEntry[] =>
  list.map((s) => ({ ...s, category: cat }));

export const IPO_2025: SymbolEntry[] = tag([
  { code: 'DSTKF', name: 'Destek Finans Faktoring', ipoPrice: 46.98 },
  { code: 'KLYPV', name: 'Kalyon Güneş Teknolojileri', ipoPrice: 70.30 },
  { code: 'BALSU', name: 'Balsu Gıda', ipoPrice: 17.57 },
  { code: 'BULGS', name: 'Bulls Girişim Sermayesi', ipoPrice: 12.18 },
  { code: 'SERNT', name: 'Seranit Granit Seramik', ipoPrice: 12.00 },
  { code: 'AKFIS', name: 'Akfen İnşaat', ipoPrice: 38.70 },
  { code: 'BIGEN', name: 'Birleşim Grup Enerji', ipoPrice: 12.14 },
  { code: 'ENDAE', name: 'Enda Enerji Holding', ipoPrice: 17.44 },
  { code: 'MOPAS', name: 'Mopaş Marketçilik', ipoPrice: 35.00 },
  { code: 'ARMGD', name: 'Armada Gıda', ipoPrice: 40.00 },
  { code: 'EGEGY', name: 'Egeyapı Avrupa GYO', ipoPrice: 15.00 },
  { code: 'VSNMD', name: 'Vişne Madencilik', ipoPrice: 37.44 },
  { code: 'GLRMK', name: 'Gülermak Ağır Sanayi', ipoPrice: 125.00 },
  { code: 'DOFRB', name: 'Dof Robotik Sanayi', ipoPrice: 45.00 },
  { code: 'ECOGR', name: 'Ecogreen Enerji Holding', ipoPrice: 10.40 },
  { code: 'MARMR', name: 'Marmara Holding' },
  { code: 'VAKFA', name: 'Vakıf Faktoring', ipoPrice: 14.20 },
  { code: 'PAHOL', name: 'Pasifik Holding', ipoPrice: 1.50 },
  { code: 'ZERGY', name: 'Zeray GYO', ipoPrice: 13.00 },
], 'ipo2025');

export const IPO_2026: SymbolEntry[] = tag([
  { code: 'EMPAE', name: 'Empa Elektronik', ipoPrice: 22.00 },
  { code: 'MEYSU', name: 'Meysu Gıda', ipoPrice: 7.50 },
  { code: 'ARFYE', name: 'Arf Bio Yenilenebilir Enerji', ipoPrice: 19.50 },
  { code: 'ZGYO', name: 'Z Gayrimenkul YO' },
  { code: 'FRMPL', name: 'Formül Plastik' },
  { code: 'UCAYM', name: 'Üçay Mühendislik' },
  { code: 'NETCD', name: 'Netcad Yazılım', ipoPrice: 46.00 },
  { code: 'AKHAN', name: 'Akhan Un Fabrikası', ipoPrice: 21.50 },
  { code: 'ATATR', name: 'Ata Turizm', ipoPrice: 11.20 },
  { code: 'BESTE', name: 'Best Brands Enerji', ipoPrice: 14.70 },
], 'ipo2026');

export const COMMODITIES: SymbolEntry[] = tag([
  { code: 'XAGTRYG', name: 'Gümüş Gram/TRY' },
  { code: 'XAUTRYG', name: 'Altın Gram/TRY' },
  { code: 'XPTTRYG', name: 'Platin Gram/TRY' },
  { code: 'XPDTRYG', name: 'Paladyum Gram/TRY' },
  { code: 'GLDTR', name: 'Altın Fonu (BİST)' },
  { code: 'SLVTR', name: 'Gümüş Fonu (BİST)' },
], 'commodities');

export const POPULAR_SYMBOLS: SymbolEntry[] = tag([
  { code: 'THYAO', name: 'Türk Hava Yolları' },
  { code: 'GARAN', name: 'Garanti Bankası' },
  { code: 'AKBNK', name: 'Akbank' },
  { code: 'SISE', name: 'Şişecam' },
  { code: 'EREGL', name: 'Ereğli Demir Çelik' },
  { code: 'KCHOL', name: 'Koç Holding' },
  { code: 'ASELS', name: 'Aselsan' },
  { code: 'BIMAS', name: 'BİM Mağazaları' },
  { code: 'TUPRS', name: 'Tüpraş' },
  { code: 'SAHOL', name: 'Sabancı Holding' },
  { code: 'PGSUS', name: 'Pegasus' },
  { code: 'TCELL', name: 'Turkcell' },
  { code: 'TOASO', name: 'Tofaş Otomobil' },
  { code: 'YKBNK', name: 'Yapı Kredi Bankası' },
  { code: 'HALKB', name: 'Halkbank' },
  { code: 'VAKBN', name: 'Vakıfbank' },
  { code: 'SASA', name: 'Sasa Polyester' },
  { code: 'FROTO', name: 'Ford Otosan' },
  { code: 'TAVHL', name: 'TAV Havalimanları' },
  { code: 'EKGYO', name: 'Emlak Konut GYO' },
  { code: 'KOZAL', name: 'Koza Altın' },
  { code: 'KOZAA', name: 'Koza Anadolu Metal' },
  { code: 'PETKM', name: 'Petkim' },
  { code: 'TTKOM', name: 'Türk Telekom' },
  { code: 'ARCLK', name: 'Arçelik' },
  { code: 'MGROS', name: 'Migros' },
  { code: 'DOHOL', name: 'Doğan Holding' },
  { code: 'VESTL', name: 'Vestel' },
  { code: 'KRDMD', name: 'Kardemir' },
  { code: 'ENKAI', name: 'Enka İnşaat' },
], 'popular');

const seen = new Set<string>();
export const ALL_SYMBOLS: SymbolEntry[] = [];
for (const s of [...IPO_2026, ...IPO_2025, ...COMMODITIES, ...POPULAR_SYMBOLS]) {
  if (!seen.has(s.code)) {
    seen.add(s.code);
    ALL_SYMBOLS.push(s);
  }
}

export const NAME_MAP: Record<string, string> = {};
ALL_SYMBOLS.forEach((s) => {
  NAME_MAP[s.code] = s.name;
});

export const IPO_PRICE_MAP: Record<string, number> = {};
ALL_SYMBOLS.forEach((s) => {
  if (s.ipoPrice != null) IPO_PRICE_MAP[s.code] = s.ipoPrice;
});

/**
 * Merge dynamically discovered IPO symbols into the global lists.
 * Called once on app startup after fetching from /api/ipo-symbols.
 */
export function addDynamicSymbols(entries: SymbolEntry[]) {
  for (const s of entries) {
    if (!seen.has(s.code)) {
      seen.add(s.code);
      ALL_SYMBOLS.unshift(s);
      NAME_MAP[s.code] = s.name;
      if (s.ipoPrice != null) IPO_PRICE_MAP[s.code] = s.ipoPrice;
    }
  }
}
