import { DestroyRef, inject, signal } from '@angular/core';
import { injectIsBrowser } from '../../core/utils/platform';


export function createCooldown(seconds: number) {
  const isBrowser = injectIsBrowser();
  const remaining = signal(0);
  let timer: ReturnType<typeof setInterval> | null = null;

  const stop = () => {
    if (timer) clearInterval(timer);
    timer = null;
  };
  inject(DestroyRef).onDestroy(stop);

  return {
    remaining: remaining.asReadonly(),
    start(): void {
      if (!isBrowser) return; // no timers on the SSR server
      stop();
      remaining.set(seconds);
      timer = setInterval(() => {
        remaining.update((s) => s - 1);
        if (remaining() <= 0) stop();
      }, 1000);
    },
  };
}