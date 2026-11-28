import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useCitySearch } from '../hooks/useCitySearch';
import { ApiError, fetchAirQuality } from '../services/api';
import { formatHourLabel, NAQI_STYLE_MAP } from '../utils/naqi';

describe('Pure utilities, ApiError, and useCitySearch hook', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('formats hour labels cleanly and exposes distinct NAQI visual styles', () => {
    expect(formatHourLabel('2026-11-28T14:00')).toBe('14:00');
    expect(formatHourLabel('07:30')).toBe('07:30');
    expect(formatHourLabel('')).toBe('--:--');
    expect(NAQI_STYLE_MAP.Severe.shortCode).toBe('SEVERE');
    expect(NAQI_STYLE_MAP.Good.shortCode).toBe('GOOD');
  });

  it('raises typed ApiError with structured backend error payload or fallback text', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(JSON.stringify({ detail: 'Rate limit hit', code: 'HTTP_429' }), {
            status: 429,
          }),
      ),
    );

    await expect(
      fetchAirQuality({
        locationName: 'Delhi',
        latitude: 28.6139,
        longitude: 77.209,
        simulatedNaqi: null,
      }),
    ).rejects.toMatchObject({
      name: 'ApiError',
      status: 429,
      code: 'HTTP_429',
      message: 'Rate limit hit',
    });

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('Bad Gateway', { status: 502 })),
    );
    try {
      await fetchAirQuality({
        locationName: 'Delhi',
        latitude: 28.6139,
        longitude: 77.209,
        simulatedNaqi: null,
      });
      throw new Error('Expected ApiError');
    } catch (err) {
      expect(err).toBeInstanceOf(ApiError);
      expect((err as ApiError).status).toBe(502);
      expect((err as ApiError).message).toContain('Bad Gateway');
    }

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('{malformed-json', { status: 504 })),
    );
    await expect(
      fetchAirQuality({
        locationName: 'Delhi',
        latitude: 28.6139,
        longitude: 77.209,
        simulatedNaqi: null,
      }),
    ).rejects.toMatchObject({ name: 'ApiError', status: 504, code: 'HTTP_504' });

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('{}', { status: 400 })),
    );
    await expect(
      fetchAirQuality({
        locationName: 'Delhi',
        latitude: 28.6139,
        longitude: 77.209,
        simulatedNaqi: null,
      }),
    ).rejects.toMatchObject({ name: 'ApiError', status: 400, code: 'HTTP_400' });
  });

  it('debounces city search by 350ms and skips short queries', async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn(
      async () =>
        new Response(
          JSON.stringify([
            {
              name: 'New Delhi',
              admin1: 'Delhi',
              country: 'India',
              latitude: 28.6139,
              longitude: 77.209,
              timezone: 'Asia/Kolkata',
            },
          ]),
          { status: 200 },
        ),
    );
    vi.stubGlobal('fetch', fetchMock);

    const { result, rerender } = renderHook(({ q }) => useCitySearch(q), {
      initialProps: { q: 'D' },
    });
    expect(fetchMock).not.toHaveBeenCalled();

    rerender({ q: 'Del' });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(360);
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(result.current.results[0]?.name).toBe('New Delhi');

    act(() => {
      result.current.clearResults();
    });
    expect(result.current.results).toEqual([]);
  });
});
