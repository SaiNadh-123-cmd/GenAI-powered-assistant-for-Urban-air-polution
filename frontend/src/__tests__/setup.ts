import '@testing-library/jest-dom/vitest';
import * as axeMatchers from 'vitest-axe/matchers';
import { expect, vi } from 'vitest';

expect.extend(axeMatchers);

if (typeof HTMLCanvasElement !== 'undefined') {
  HTMLCanvasElement.prototype.getContext = vi.fn(
    () =>
      ({
        measureText: () => ({ width: 0 }),
        fillRect: () => undefined,
        clearRect: () => undefined,
        getImageData: () => ({ data: new Uint8ClampedArray(4) }),
        putImageData: () => undefined,
        createImageData: () => [],
        setTransform: () => undefined,
        drawImage: () => undefined,
        save: () => undefined,
        restore: () => undefined,
      }) as unknown as RenderingContext,
  ) as unknown as HTMLCanvasElement['getContext'];
}

if (typeof window !== 'undefined') {
  const originalGetComputedStyle = window.getComputedStyle.bind(window);
  window.getComputedStyle = ((elt: Element, pseudoElt?: string | null) =>
    originalGetComputedStyle(
      elt,
      pseudoElt ? undefined : undefined,
    )) as typeof window.getComputedStyle;
}

if (typeof window !== 'undefined' && !window.matchMedia) {
  window.matchMedia = (query: string) =>
    ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => undefined,
      removeListener: () => undefined,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      dispatchEvent: () => false,
    }) as MediaQueryList;
}
