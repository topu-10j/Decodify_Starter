import { afterEach, describe, expect, it, vi } from 'vitest';
import { InputManager } from '@/systems/InputManager';

describe('InputManager phase input', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('queues one phase action per key press and clears stale input', () => {
    const listeners = new Map<string, EventListener>();
    const fakeWindow = {
      addEventListener: vi.fn((type: string, listener: EventListener) => {
        listeners.set(type, listener);
      }),
      removeEventListener: vi.fn(),
    } as unknown as Window;
    vi.stubGlobal('window', fakeWindow);

    const manager = new InputManager();
    const dispatch = (type: string, event: Partial<KeyboardEvent>) => {
      listeners.get(type)?.(event as Event);
    };
    const keyEvent = (repeat: boolean) => ({
      code: 'KeyQ',
      repeat,
      preventDefault: vi.fn(),
    });

    const firstPress = keyEvent(false);
    dispatch('keydown', firstPress);
    expect(firstPress.preventDefault).not.toHaveBeenCalled();
    expect(manager.consumePhase()).toBe(true);
    dispatch('keydown', keyEvent(true));
    expect(manager.consumePhase()).toBe(false);

    dispatch('keyup', keyEvent(false));
    dispatch('keydown', keyEvent(false));
    manager.clearTransient();
    expect(manager.consumePhase()).toBe(false);

    dispatch('keydown', keyEvent(false));
    dispatch('blur', {});
    expect(manager.consumePhase()).toBe(false);
    manager.destroy();
  });
});
