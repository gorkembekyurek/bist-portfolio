import { PropsWithChildren, RefObject, useEffect, useLayoutEffect, useRef } from 'react';
import { useIonRouter } from '@ionic/react';
import { IonReactRouter } from '@ionic/react-router';

type HistoryChange = Parameters<IonReactRouter['handleHistoryChange']>;

/**
 * On the browser's back or forward, Ionic shows the page that led to the current one without looking at the address.
 * After a tab switch these are different pages, so the screen and the address part ways. Such a move is handed to Ionic
 * as a tab switch, which does follow the address; an ordinary "back" still goes through Ionic's own handling.
 */
class AddressRouter extends IonReactRouter {
  openedFrom?: string;
  handleHistoryChange(location: HistoryChange[0], action: HistoryChange[1]) {
    if (action !== 'POP' || !this.openedFrom || this.openedFrom === location.pathname) super.handleHistoryChange(location, action);
    else super.handleHistoryChange({ ...location, state: { direction: 'none' } }, 'PUSH');
  }
}

function RouterSetup({ router }: { router: RefObject<AddressRouter | null> }) {
  const { pushedByRoute } = useIonRouter().routeInfo;
  useLayoutEffect(() => { if (router.current) router.current.openedFrom = pushedByRoute; }, [router, pushedByRoute]);
  // The outer outlet only ever holds the tabs, yet it competes with the inner one for the back swipe and then does nothing.
  useEffect(() => {
    const outer = document.querySelector<HTMLIonRouterOutletElement>('ion-router-outlet');
    if (outer) outer.swipeHandler = undefined;
  }, []);
  return null;
}

export default function AppRouter({ children }: PropsWithChildren) {
  const router = useRef<AddressRouter>(null);
  return <AddressRouter ref={router}><RouterSetup router={router} />{children}</AddressRouter>;
}
