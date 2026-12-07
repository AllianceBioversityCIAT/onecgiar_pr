import { enabledMenuItems, handleMenuKeydown } from './menu-keyboard.util';

describe('menu-keyboard.util', () => {
  let root: HTMLElement;
  let items: HTMLElement[];

  beforeEach(() => {
    root = document.createElement('div');
    root.innerHTML = `
      <button role="menuitem" id="a">A</button>
      <button role="menuitem" id="b" disabled>B</button>
      <button role="menuitem" id="c">C</button>
      <button role="menuitem" id="d">D</button>
      <button id="not-an-item">X</button>`;
    document.body.appendChild(root);
    items = enabledMenuItems(root);
  });

  afterEach(() => root.remove());

  const key = (k: string) => new KeyboardEvent('keydown', { key: k, cancelable: true });

  it('lists only enabled menu items, in DOM order', () => {
    expect(items.map(i => i.id)).toEqual(['a', 'c', 'd']);
  });

  it('returns no items without a root', () => {
    expect(enabledMenuItems(null)).toEqual([]);
    expect(enabledMenuItems(undefined)).toEqual([]);
  });

  it('ArrowDown moves to the next item and wraps to the first', () => {
    items[1].focus();
    const event = key('ArrowDown');
    handleMenuKeydown(event, items, jest.fn());
    expect(document.activeElement?.id).toBe('d');
    expect(event.defaultPrevented).toBe(true);
    handleMenuKeydown(key('ArrowDown'), items, jest.fn());
    expect(document.activeElement?.id).toBe('a');
  });

  it('ArrowDown with focus outside the menu goes to the first item', () => {
    handleMenuKeydown(key('ArrowDown'), items, jest.fn());
    expect(document.activeElement?.id).toBe('a');
  });

  it('ArrowUp moves to the previous item and wraps to the last', () => {
    items[0].focus();
    handleMenuKeydown(key('ArrowUp'), items, jest.fn());
    expect(document.activeElement?.id).toBe('d');
    handleMenuKeydown(key('ArrowUp'), items, jest.fn());
    expect(document.activeElement?.id).toBe('c');
  });

  it('Home and End go to the first and last items', () => {
    items[1].focus();
    handleMenuKeydown(key('End'), items, jest.fn());
    expect(document.activeElement?.id).toBe('d');
    handleMenuKeydown(key('Home'), items, jest.fn());
    expect(document.activeElement?.id).toBe('a');
  });

  it('Tab calls onTab and does not prevent the default move', () => {
    const onTab = jest.fn();
    const event = key('Tab');
    handleMenuKeydown(event, items, onTab);
    expect(onTab).toHaveBeenCalledTimes(1);
    expect(event.defaultPrevented).toBe(false);
  });

  it('ignores other keys', () => {
    items[0].focus();
    const onTab = jest.fn();
    const event = key('Enter');
    handleMenuKeydown(event, items, onTab);
    expect(document.activeElement?.id).toBe('a');
    expect(onTab).not.toHaveBeenCalled();
    expect(event.defaultPrevented).toBe(false);
  });
});
