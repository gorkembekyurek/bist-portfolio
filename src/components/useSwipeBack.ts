import React, { useRef } from 'react';
import { useIonRouter } from '@ionic/react';

export function useSwipeBack() {
  const router = useIonRouter();
  const swipeStart = useRef<{ x: number; y: number; time: number; id: number } | null>(null);
  const goBack = () => {
    swipeStart.current = null;
    if (router.canGoBack()) router.goBack();
    else router.push('/portfolio', 'back', 'replace');
  };
  const startSwipe = (event: React.PointerEvent) => {
    swipeStart.current = null;
    // File inputs are exempt: a drag never opens the file dialog, so the CSV drop zone can still start a back swipe.
    if (!event.isPrimary || event.button !== 0 || (event.target as HTMLElement).closest('button, ion-button, a, input:not([type=file]), select, textarea, summary, .table-scroll')) return;
    swipeStart.current = { x: event.clientX, y: event.clientY, time: Date.now(), id: event.pointerId };
  };
  const endSwipe = (event: React.PointerEvent) => {
    const start = swipeStart.current;
    swipeStart.current = null;
    if (!start || start.id !== event.pointerId) return;
    const dx = event.clientX - start.x, dy = Math.abs(event.clientY - start.y);
    if (dx > 90 && dy < 60 && dx > dy * 2 && Date.now() - start.time < 900) goBack();
  };
  return { goBack, swipeProps: { onPointerDown: startSwipe, onPointerUp: endSwipe, onPointerCancel: () => { swipeStart.current = null; } } };
}
