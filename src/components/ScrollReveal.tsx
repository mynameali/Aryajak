import { type ReactNode, useEffect, useRef, useState } from 'react';

interface ScrollRevealProps {
  children: ReactNode;
  className?: string;
  delayMs?: number;
}

type RevealCallback = () => void;

let sharedObserver: IntersectionObserver | null = null;
const callbackMap = new WeakMap<Element, RevealCallback>();

function getSharedObserver(): IntersectionObserver | null {
  if (typeof window === 'undefined' || !('IntersectionObserver' in window)) return null;
  if (!sharedObserver) {
    sharedObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const cb = callbackMap.get(entry.target);
            if (cb) {
              cb();
              callbackMap.delete(entry.target);
            }
            sharedObserver?.unobserve(entry.target);
          }
        }
      },
      { rootMargin: '0px 0px -48px 0px', threshold: 0.08 }
    );
  }
  return sharedObserver;
}

/**
 * Zero-dependency scroll reveal using a single shared IntersectionObserver.
 * Keeps transform unset after reveal so position:fixed children stay viewport-anchored.
 */
export function ScrollReveal({ children, className = '', delayMs = 0 }: ScrollRevealProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (visible) return;
    const el = ref.current;
    const observer = getSharedObserver();
    if (!el || !observer) {
      setVisible(true);
      return;
    }

    let timer: number | undefined;
    callbackMap.set(el, () => {
      if (delayMs > 0) {
        timer = window.setTimeout(() => setVisible(true), delayMs);
      } else {
        setVisible(true);
      }
    });
    observer.observe(el);

    return () => {
      if (timer !== undefined) window.clearTimeout(timer);
      callbackMap.delete(el);
      observer.unobserve(el);
    };
  }, [visible, delayMs]);

  return (
    <div
      ref={ref}
      className={`${visible ? 'reveal-visible' : 'reveal-init'} ${className}`.trim()}
    >
      {children}
    </div>
  );
}
