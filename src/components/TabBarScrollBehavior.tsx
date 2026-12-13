import { useEffect } from 'react';
import { useLocation } from 'react-router';

export default function TabBarScrollBehavior() {
  const { pathname } = useLocation();
  useEffect(() => {
    let lastTop = 0;
    let travel = 0;
    let content: HTMLElement | null = null;
    const show = (hidden: boolean) => {
      const bar = document.querySelector<HTMLElement>('.floating-tab-bar');
      if (!bar) return;
      bar.classList.toggle('is-scroll-hidden', hidden);
      bar.inert = hidden;
      if (hidden) bar.setAttribute('aria-hidden', 'true');
      else bar.removeAttribute('aria-hidden');
    };
    show(false);
    const scroll = (event: Event) => {
      const target = event.target as HTMLElement;
      if (target.tagName !== 'ION-CONTENT' || target.closest('.ion-page-hidden')) return;
      const top = Math.max(0, (event as CustomEvent<{ scrollTop: number }>).detail.scrollTop);
      if (content !== target) { content = target; lastTop = 0; travel = 0; }
      const delta = top - lastTop;
      lastTop = top;
      if (top <= 24) { travel = 0; show(false); return; }
      if (Math.abs(delta) < 1) return;
      travel = Math.sign(delta) === Math.sign(travel) ? travel + delta : delta;
      if (travel > 18) show(true);
      if (travel < -10) show(false);
    };
    const keyboard = (event: KeyboardEvent) => { if (event.key === 'Tab') show(false); };
    document.addEventListener('ionScroll', scroll);
    document.addEventListener('keydown', keyboard);
    return () => {
      document.removeEventListener('ionScroll', scroll);
      document.removeEventListener('keydown', keyboard);
      show(false);
    };
  }, [pathname]);
  return null;
}
