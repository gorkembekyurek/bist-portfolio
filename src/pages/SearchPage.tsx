import React, { useState, useMemo } from 'react';
import {
  IonPage,
  IonContent,
  IonSearchbar,
  IonList,
  IonItem,
  IonChip,
  IonIcon,
  IonNote,
} from '@ionic/react';
import {
  trendingUpOutline,
  diamondOutline,
  flameOutline,
  rocketOutline,
  timeOutline,
  chevronDownOutline,
} from 'ionicons/icons';
import { useHistory } from 'react-router';
import { ALL_SYMBOLS, CATEGORY_LABELS, SymbolCategory } from '../data/symbols';
import './SearchPage.css';

const CATEGORY_ICONS: Record<SymbolCategory, string> = {
  ipo_dynamic: rocketOutline,
  ipo2026: rocketOutline,
  ipo2025: timeOutline,
  commodities: diamondOutline,
  popular: flameOutline,
};

const CATEGORY_COLORS: Record<SymbolCategory, string> = {
  ipo_dynamic: 'tertiary',
  ipo2026: 'tertiary',
  ipo2025: 'secondary',
  commodities: 'warning',
  popular: 'danger',
};

function normalize(s: string): string {
  return s
    .toUpperCase()
    .replace(/İ/g, 'I')
    .replace(/Ğ/g, 'G')
    .replace(/Ü/g, 'U')
    .replace(/Ş/g, 'S')
    .replace(/Ö/g, 'O')
    .replace(/Ç/g, 'C');
}

const SearchPage: React.FC = () => {
  const [query, setQuery] = useState('');
  const [expanded, setExpanded] = useState<Partial<Record<SymbolCategory, boolean>>>({ ipo2026: true, popular: true });
  const history = useHistory();

  const results = useMemo(() => {
    const q = query.trim();
    if (q.length === 0) return [];

    const normQ = normalize(q);

    return ALL_SYMBOLS.filter((s) => {
      const normCode = normalize(s.code);
      const normName = normalize(s.name);
      return normCode.includes(normQ) || normName.includes(normQ);
    });
  }, [query]);

  const showInitial = query.trim().length === 0;

  const groupedByCategory = useMemo(() => {
    const groups: Partial<Record<SymbolCategory, typeof ALL_SYMBOLS>> = {};
    for (const s of ALL_SYMBOLS) {
      if (!groups[s.category]) groups[s.category] = [];
      groups[s.category]!.push(s);
    }
    return groups;
  }, []);

  const handleSelect = (code: string) => {
    history.push(`/stock/${code}`);
  };

  const highlightMatch = (text: string, q: string) => {
    if (!q) return text;
    const normText = normalize(text);
    const normQ = normalize(q);
    const idx = normText.indexOf(normQ);
    if (idx === -1) return text;
    const before = text.slice(0, idx);
    const match = text.slice(idx, idx + q.length);
    const after = text.slice(idx + q.length);
    return (
      <>
        {before}
        <span className="search-highlight">{match}</span>
        {after}
      </>
    );
  };

  return (
    <IonPage>
      

      <IonContent scrollEvents className="tab-content"><header className="tab-page-heading"><div><span className="tab-eyebrow">PİYASALAR</span><h1>Hisse ara</h1><p>Şirketleri keşfet, fiyatlarını ve değişimlerini incele.</p></div></header><div className="tab-search-panel"><IonSearchbar
            value={query}
            onIonInput={(e) => setQuery(e.detail.value || '')}
            placeholder="Kısaltma veya isim yazın..."
            debounce={0}
            animated
            className="search-bar"
          /></div>
        {!showInitial && results.length === 0 && (
          <div className="search-empty">
            <IonIcon icon={trendingUpOutline} className="search-empty-icon" />
            <h2>Sonuç bulunamadı</h2>
            <p>"{query}" ile eşleşen hisse yok</p>
          </div>
        )}

        {!showInitial && results.length > 0 && (
          <IonList className="search-results-list">
            {results.map((s) => (
              <IonItem
                key={s.code}
                button
                detail
                onClick={() => handleSelect(s.code)}
                className="search-result-item"
              >
                <div className="search-result-content">
                  <div className="search-result-top">
                    <span className="search-result-code">
                      {highlightMatch(s.code, query.trim())}
                    </span>
                    <IonChip
                      className="search-category-chip"
                      color={CATEGORY_COLORS[s.category]}
                      outline
                    >
                      <IonIcon icon={CATEGORY_ICONS[s.category]} />
                      {CATEGORY_LABELS[s.category]}
                    </IonChip>
                  </div>
                  <span className="search-result-name">
                    {highlightMatch(s.name, query.trim())}
                  </span>
                </div>
              </IonItem>
            ))}
          </IonList>
        )}

        {showInitial && (
          <div className="search-categories">
            {(['ipo2026', 'popular', 'ipo2025', 'commodities', 'ipo_dynamic'] as SymbolCategory[]).filter(cat => groupedByCategory[cat]?.length).map((cat) => (
              <div key={cat} className="search-category-section">
                <h2 className="search-category-title"><button type="button" className="search-category-header" aria-expanded={!!expanded[cat]} aria-controls={`search-category-${cat}`} onClick={() => setExpanded(current => ({ ...current, [cat]: !current[cat] }))}>
                  <IonIcon icon={CATEGORY_ICONS[cat]} color={CATEGORY_COLORS[cat]} />
                  <span>{CATEGORY_LABELS[cat]}</span>
                  <IonNote>{groupedByCategory[cat]!.length} hisse</IonNote>
                  <IonIcon className="search-category-chevron" icon={chevronDownOutline} aria-hidden="true" />
                </button></h2>
                <div id={`search-category-${cat}`} className="search-category-panel" hidden={!expanded[cat]}><div className="search-chip-grid">
                  {groupedByCategory[cat]!.map((s) => (
                    <IonChip
                      key={s.code}
                      onClick={() => handleSelect(s.code)}
                      className="search-browse-chip"
                      outline
                    >
                      {s.code}
                    </IonChip>
                  ))}
                </div></div>
              </div>
            ))}
          </div>
        )}
      </IonContent>
    </IonPage>
  );
};

export default SearchPage;

