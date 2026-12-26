import React, { useRef } from 'react';
import { useIonRouter } from '@ionic/react';

/** fallback: where "back" leads when the page was not opened from another page. */
export function useSwipeBack(fallback = '/portfolio') {
  const router = useIonRouter();
  const swipeStart = useRef<{ x: number; y: number; time: number; id: number } | null>(null);
  // Ionic has its own back swipe from the left edge. It may or may not react (its two nested outlets compete for the
  // gesture), so watch for the page change it starts: when it does, going back here too would skip a page.
  const ionicSwiping = useRef(false);
  const stopWatching = useRef(() => {});
  const watchIonic = (page: Element) => {
    const outlet = page.closest('ion-router-outlet');
    const onChange = () => { ionicSwiping.current = true; };
    stopWatching.current();
    ionicSwiping.current = false;
    outlet?.addEventListener('ionNavWillChange', onChange);
    stopWatching.current = () => outlet?.removeEventListener('ionNavWillChange', onChange);
  };
  const goBack = () => {
    swipeStart.current = null;
    // A page reopened from its tab can have history but no page that led to it; Ionic would then go to "/".
    if (router.canGoBack() && router.routeInfo.pushedByRoute) router.goBack();
    else router.push(fallback, 'back', 'replace');
  };
  const startSwipe = (event: React.PointerEvent) => {
    swipeStart.current = null;
    // File inputs are exempt: a drag never opens the file dialog, so the CSV drop zone can still start a back swipe.
    if (!event.isPrimary || event.button !== 0 || (event.target as HTMLElement).closest('button, ion-button, a, input:not([type=file]), select, textarea, summary, .table-scroll')) return;
    swipeStart.current = { x: event.clientX, y: event.clientY, time: Date.now(), id: event.pointerId };
    watchIonic(event.currentTarget);
  };
  const endSwipe = (event: React.PointerEvent) => {
    const start = swipeStart.current;
    swipeStart.current = null;
    stopWatching.current();
    if (!start || start.id !== event.pointerId || ionicSwiping.current) return;
    const dx = event.clientX - start.x, dy = Math.abs(event.clientY - start.y);
    if (dx > 90 && dy < 60 && dx > dy * 2 && Date.now() - start.time < 900) goBack();
  };
  return { goBack, swipeProps: { onPointerDown: startSwipe, onPointerUp: endSwipe, onPointerCancel: () => { swipeStart.current = null; stopWatching.current(); } } };
}
