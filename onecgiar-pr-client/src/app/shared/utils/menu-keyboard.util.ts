/**
 * Keyboard behaviour shared by the dropdown menus that list `role="menuitem"` buttons (the
 * Export ▾ menus of the bilateral results list and the Science Program results page).
 *
 * Why this exists: both menus carried the same `switch` and the same item query, copied line for
 * line (ITSM-1739 copied the bilateral menu on purpose to keep roles and keys identical). SonarCloud
 * flagged that copy as duplicated new code on release PR #819. One helper keeps the two menus
 * behaving the same by construction instead of by copy.
 */

/** Enabled `role="menuitem"` elements inside `root`, in DOM order. No root, no items. */
export function enabledMenuItems(root: HTMLElement | null | undefined): HTMLElement[] {
  if (!root) return [];
  return Array.from(root.querySelectorAll<HTMLElement>('[role="menuitem"]:not([disabled])'));
}

/**
 * Moves focus between `items` for ArrowDown / ArrowUp (wrapping), Home and End, and calls
 * `onTab` on Tab so the caller can close the menu. Other keys are left alone.
 */
export function handleMenuKeydown(event: KeyboardEvent, items: HTMLElement[], onTab: () => void): void {
  const index = items.indexOf(document.activeElement as HTMLElement);
  switch (event.key) {
    case 'ArrowDown':
      event.preventDefault();
      items[(index + 1) % items.length]?.focus();
      break;
    case 'ArrowUp':
      event.preventDefault();
      items[index <= 0 ? items.length - 1 : index - 1]?.focus();
      break;
    case 'Home':
      event.preventDefault();
      items[0]?.focus();
      break;
    case 'End':
      event.preventDefault();
      items[items.length - 1]?.focus();
      break;
    case 'Tab':
      onTab();
      break;
  }
}
