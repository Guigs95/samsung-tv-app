// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FocusManager } from '../src/ui/focus';
import { ScreenStack, type Screen } from '../src/ui/screens';

function makeScreen(name: string): Screen {
  const el = document.createElement('section');
  el.innerHTML = `<button data-focusable>${name}</button>`;
  return { el, focus: new FocusManager(el) };
}

describe('ScreenStack', () => {
  let container: HTMLElement;
  let onExit: () => void;
  let stack: ScreenStack;

  beforeEach(() => {
    container = document.createElement('div');
    onExit = vi.fn();
    stack = new ScreenStack(container, onExit);
  });

  it("n'affiche que l'écran du dessus et lui donne le focus", () => {
    const home = makeScreen('home');
    const settings = makeScreen('settings');
    stack.push(home);
    stack.push(settings);
    expect(home.el.hidden).toBe(true);
    expect(settings.el.hidden).toBe(false);
    expect(settings.focus.focused?.textContent).toBe('settings');
  });

  it("Retour dépile et restaure le focus de l'écran précédent", () => {
    const home = makeScreen('home');
    stack.push(home);
    stack.push(makeScreen('settings'));
    stack.handleKey('Back');
    expect(stack.size).toBe(1);
    expect(home.el.hidden).toBe(false);
    expect(home.focus.focused?.classList.contains('is-focused')).toBe(true);
  });

  it('Retour sur le dernier écran demande à quitter', () => {
    stack.push(makeScreen('home'));
    stack.handleKey('Back');
    expect(stack.size).toBe(1);
    expect(onExit).toHaveBeenCalledOnce();
  });

  it("OK déclenche l'élément focalisé", () => {
    const home = makeScreen('home');
    const onClick = vi.fn();
    home.el.querySelector('button')!.addEventListener('click', onClick);
    stack.push(home);
    stack.handleKey('Enter');
    expect(onClick).toHaveBeenCalledOnce();
  });
});
