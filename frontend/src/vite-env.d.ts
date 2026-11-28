/// <reference types="vite/client" />

import 'vitest';
import type { AxeMatchers } from 'vitest-axe/matchers';

declare module 'vitest' {
  interface Assertion<T = unknown> extends AxeMatchers {
    readonly _typeBrand?: T;
  }
  interface AsymmetricMatchersContaining extends AxeMatchers {}
}
