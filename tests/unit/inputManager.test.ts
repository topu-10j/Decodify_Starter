import { afterEach, describe, expect, it, vi } from 'vitest';
import { InputManager } from '@/systems/InputManager';

describe('InputManager ability input', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('queues one phase or dash action per key press and prevents pause leakage', () => {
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
    const keyEvent = (code: string, repeat = false) => ({
      code,
      repeat,
      preventDefault: vi.fn(),
    });

    const firstPress = keyEvent('KeyQ');
    dispatch('keydown', firstPress);
    expect(firstPress.preventDefault).not.toHaveBeenCalled();
    expect(manager.consumePhase()).toBe(true);
    dispatch('keydown', keyEvent('KeyQ', true));
    expect(manager.consumePhase()).toBe(false);

    const firstDash = keyEvent('ShiftLeft');
    dispatch('keydown', firstDash);
    expect(firstDash.preventDefault).toHaveBeenCalledOnce();
    expect(manager.consumeDash()).toBe(true);
    dispatch('keydown', keyEvent('ShiftLeft', true));
    expect(manager.consumeDash()).toBe(false);

    dispatch('keyup', keyEvent('ShiftLeft'));
    dispatch('keydown', keyEvent('ShiftLeft'));
    manager.clearTransient();
    expect(manager.consumeDash()).toBe(false);

    manager.setGameplayActionsEnabled(false);
    dispatch('keydown', keyEvent('KeyQ'));
    dispatch('keydown', keyEvent('ShiftRight'));
    expect(manager.consumePhase()).toBe(false);
    expect(manager.consumeDash()).toBe(false);

    manager.setGameplayActionsEnabled(true);
    expect(manager.consumePhase()).toBe(false);
    expect(manager.consumeDash()).toBe(false);

    dispatch('keydown', keyEvent('KeyQ'));
    dispatch('keydown', keyEvent('ShiftLeft'));
    dispatch('blur', {});
    expect(manager.consumePhase()).toBe(false);
    expect(manager.consumeDash()).toBe(false);

    dispatch('keydown', keyEvent('Space'));
    expect(manager.consumeJump()).toBe(true);
    dispatch('keydown', keyEvent('Space'));
    manager.setTouch('left', true);
    dispatch('blur', {});
    expect(manager.consumeJump()).toBe(false);
    expect(manager.jumpHeld).toBe(false);
    expect(manager.left).toBe(false);

    dispatch('keydown', keyEvent('KeyA'));
    expect(manager.left).toBe(true);
    manager.setGameplayActionsEnabled(false);
    expect(manager.left).toBe(false);
    dispatch('keydown', keyEvent('KeyD'));
    dispatch('keydown', keyEvent('Space'));
    dispatch('keydown', keyEvent('ShiftLeft'));
    manager.setTouch('right', true);
    manager.setTouch('jump', true);
    expect(manager.right).toBe(false);
    expect(manager.jumpHeld).toBe(false);
    expect(manager.consumeJump()).toBe(false);
    expect(manager.consumeDash()).toBe(false);

    manager.setGameplayActionsEnabled(true);
    expect(manager.right).toBe(false);
    expect(manager.consumeJump()).toBe(false);
    expect(manager.consumeDash()).toBe(false);
    manager.destroy();
  });
});
