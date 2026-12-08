import { afterEach, describe, expect, it, vi } from 'vitest';
import { ask } from '@/ai/client';
import { requestHint, resetHintState, type LevelFacts, type PlayerSnapshot } from '@/ai/nexus';

afterEach(() => {
  resetHintState();
  vi.unstubAllGlobals();
});

describe('AI client cancellation', () => {
  it('passes caller cancellation through to fetch and falls back safely', async () => {
    let requestSignal: AbortSignal | null | undefined;
    const fetchMock = vi.fn((_input: RequestInfo | URL, init?: RequestInit) => {
      requestSignal = init?.signal;
      return new Promise<Response>((_resolve, reject) => {
        requestSignal?.addEventListener('abort', () => reject(new Error('aborted')), {
          once: true,
        });
      });
    });
    vi.stubGlobal('fetch', fetchMock);

    const controller = new AbortController();
    const result = ask('Check this route.', { signal: controller.signal });
    controller.abort();

    await expect(result).resolves.toBeNull();
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(requestSignal?.aborted).toBe(true);
  });

  it('distinguishes a fetched live reply from a cache hit by fetch count', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({ choices: [{ message: { content: 'Live gateway response.' } }] }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );
    vi.stubGlobal('fetch', fetchMock);

    const snapshot: PlayerSnapshot = {
      levelId: 'test-level',
      phase: 'normal',
      lives: 3,
      coins: 0,
      score: 0,
      deaths: 0,
      elapsedMs: 0,
      dashReady: true,
      xTile: 0,
      yTile: 0,
    };
    const facts: LevelFacts = {
      levelId: 'test-level',
      zones: [],
      defaultHint: 'Look around.',
    };

    const live = await requestHint(snapshot, facts);
    expect(live).toEqual({ text: 'Live gateway response.', source: 'live' });
    expect(fetchMock).toHaveBeenCalledOnce();

    const cached = await requestHint(snapshot, facts);
    expect(cached).toEqual({ text: 'Live gateway response.', source: 'live' });
    expect(fetchMock).toHaveBeenCalledOnce();
  });
});
