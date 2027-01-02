import { useEffect, useLayoutEffect, useRef } from 'react';
import { useHistory } from 'react-router';
import { useIonRouter } from '@ionic/react';

/** A press is let through after this long even if a page still looks unfinished, so the menu can never stop working. */
const LONGEST_WAIT = 1500;
const PAGE = 'ion-tabs ion-router-outlet > .ion-page';

/**
 * Ionic mixes up its pages when the tab changes again before the last change is on screen: the wrong page stays, or two
 * on top of each other. A bottom menu press that comes too early waits here; of several, only the last one counts.
 */
export default function TabPressQueue() {
  const history = useHistory();
  const { pathname } = useIonRouter().routeInfo;
  const rendered = useRef(pathname);
  useLayoutEffect(() => { rendered.current = pathname; }, [pathname]);
  useEffect(() => {
    let waiting: HTMLElement | null = null;
    let since = 0, frame = 0, replaying = false;
    // The address changes first, then the new page is added unseen, and last the page that was left is hidden.
    const changing = () => rendered.current !== history.location.pathname
      || document.querySelector(`${PAGE}.ion-page-invisible`) !== null
      || document.querySelectorAll(`${PAGE}:not(.ion-page-hidden)`).length > 1;
    const check = () => {
      if (changing() && performance.now() - since < LONGEST_WAIT) { frame = requestAnimationFrame(check); return; }
      const button = waiting;
      waiting = null;
      replaying = true;
      button?.click();
      replaying = false;
    };
    const press = (event: Event) => {
      if (replaying || (!waiting && !changing())) return;
      event.stopImmediatePropagation();
      if (!waiting) { since = performance.now(); frame = requestAnimationFrame(check); }
      waiting = event.target as HTMLElement;
    };
    document.addEventListener('ionTabButtonClick', press, true);
    return () => { cancelAnimationFrame(frame); document.removeEventListener('ionTabButtonClick', press, true); };
  }, [history]);
  return null;
}
