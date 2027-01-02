import { useEffect } from 'react';
import { useHistory } from 'react-router';

/** Left to right, as in the bottom menu; "+" is not a tab to slide to or from. */
const TABS: (string | undefined)[] = ['portfolio', 'watchlist', 'transactions', 'settings'];
const SHIFT = 16;
const PAGE = { duration: 200, easing: 'cubic-bezier(.2,.8,.2,1)' };
const ICON = { duration: 180, easing: 'ease-out' };

/**
 * Slides the entering page in slightly when a bottom menu button switches tabs. Ionic never animates tab switches, so
 * this runs on top of its transition without delaying it. "+" and every other navigation keep Ionic's own behaviour.
 */
export default function TabTransition() {
  const history = useHistory();
  useEffect(() => {
    let lastTab: string | undefined;
    let pending: { shift: number; key?: string } | null = null;
    const forget = () => { pending = null; };
    // No button is selected on pages such as a stock detail; the tab that led there still counts as the one being left.
    const tabChanged = (event: Event) => {
      lastTab = (event as CustomEvent<{ tab?: string | null }>).detail.tab ?? lastTab;
    };
    // Bubbles up after Ionic has changed the address, but before the buttons show the new selection.
    const tabClick = (event: Event) => {
      const button = event.target as HTMLIonTabButtonElement;
      if (button.selected || button.tab === 'add' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      button.querySelector('ion-icon')?.animate?.({ transform: ['none', 'scale(1.12)', 'none'] }, ICON);
      const from = TABS.indexOf(lastTab), to = TABS.indexOf(button.tab);
      if (from < 0 || from === to) return;
      pending = { shift: to > from ? SHIFT : -SHIFT, key: history.location.key };
    };
    // Fires just before the page becomes visible, so it never shows at its final place first.
    const pageEnter = (event: Event) => {
      const entry = pending;
      pending = null;
      // Ionic can drop a tab switch during quick taps; its direction must not leak into a later navigation.
      if (!entry || entry.key !== history.location.key) return;
      (event.target as HTMLElement).animate?.(
        { transform: [`translateX(${entry.shift}px)`, 'none'], opacity: [0, 1] }, PAGE);
    };
    document.addEventListener('pointerdown', forget, true);
    document.addEventListener('ionTabBarChanged', tabChanged);
    document.addEventListener('ionTabButtonClick', tabClick);
    document.addEventListener('ionViewWillEnter', pageEnter, true);
    return () => {
      document.removeEventListener('pointerdown', forget, true);
      document.removeEventListener('ionTabBarChanged', tabChanged);
      document.removeEventListener('ionTabButtonClick', tabClick);
      document.removeEventListener('ionViewWillEnter', pageEnter, true);
    };
  }, [history]);
  return null;
}
