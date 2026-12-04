// Site-wide interactive effects:
// 1. Cards with the class "card-3d" tilt slightly toward the mouse and show a soft
//    light under the pointer (mouse/trackpad only, not touch).
// 2. Elements with "card-3d" or a data-reveal attribute fade up as they scroll into view.
// Both are switched off for visitors who ask their device for reduced motion.

const MAX_TILT_DEG = 5;

export function initInteractiveEffects(): () => void {
  if (typeof window === 'undefined') return () => {};

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const cleanups: Array<() => void> = [];

  // ---- Tilt + spotlight ----
  if (!reduceMotion && finePointer) {
    let activeCard: HTMLElement | null = null;
    let frame = 0;

    const reset = (card: HTMLElement) => {
      card.style.removeProperty('--tilt-x');
      card.style.removeProperty('--tilt-y');
    };

    const onPointerMove = (e: PointerEvent) => {
      const card = (e.target as Element | null)?.closest?.('.card-3d') as HTMLElement | null;
      if (activeCard && activeCard !== card) reset(activeCard);
      activeCard = card;
      if (!card) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const rect = card.getBoundingClientRect();
        const x = (e.clientX - rect.left) / rect.width;
        const y = (e.clientY - rect.top) / rect.height;
        card.style.setProperty('--mx', `${(x * 100).toFixed(1)}%`);
        card.style.setProperty('--my', `${(y * 100).toFixed(1)}%`);
        card.style.setProperty('--tilt-y', `${((x - 0.5) * 2 * MAX_TILT_DEG).toFixed(2)}deg`);
        card.style.setProperty('--tilt-x', `${((0.5 - y) * 2 * MAX_TILT_DEG).toFixed(2)}deg`);
      });
    };

    const onPointerLeaveWindow = () => {
      if (activeCard) reset(activeCard);
      activeCard = null;
    };

    document.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('pointerleave', onPointerLeaveWindow);
    cleanups.push(() => {
      cancelAnimationFrame(frame);
      document.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('pointerleave', onPointerLeaveWindow);
    });
  }

  // ---- Reveal on scroll ----
  if (!reduceMotion && 'IntersectionObserver' in window) {
    const selector = '.card-3d, [data-reveal]';
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.08 }
    );

    const observeAll = (root: ParentNode) => {
      root.querySelectorAll(selector).forEach((el) => {
        if (!el.classList.contains('is-visible')) observer.observe(el);
      });
    };

    observeAll(document);
    document.documentElement.classList.add('reveal-ready');

    // Cards added later (another page of results, switching sections) are observed too
    const mutations = new MutationObserver((records) => {
      records.forEach((record) => {
        record.addedNodes.forEach((node) => {
          if (node instanceof Element) {
            if (node.matches(selector)) observer.observe(node);
            observeAll(node);
          }
        });
      });
    });
    mutations.observe(document.body, { childList: true, subtree: true });

    cleanups.push(() => {
      observer.disconnect();
      mutations.disconnect();
      document.documentElement.classList.remove('reveal-ready');
    });
  }

  return () => cleanups.forEach((fn) => fn());
}
