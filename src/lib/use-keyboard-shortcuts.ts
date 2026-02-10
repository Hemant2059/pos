import { useEffect } from 'react';

export interface ShortcutConfig {
  key: string;
  ctrl?: boolean;
  alt?: boolean;
  shift?: boolean;
  description: string;
  action: () => void;
  context?: 'cart' | 'payment' | 'both';
  preventDefault?: boolean;
}

interface UseKeyboardShortcutsOptions {
  shortcuts: ShortcutConfig[];
  enabled?: boolean;
  currentContext?: 'cart' | 'payment';
}

export function useKeyboardShortcuts({
  shortcuts,
  enabled = true,
  currentContext = 'cart',
}: UseKeyboardShortcutsOptions) {
  useEffect(() => {
    if (!enabled) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      // Don't trigger shortcuts when user is typing in input fields
      const target = event.target as HTMLElement;
      const isInputField =
        target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.isContentEditable;

      // Allow ESC to work even in input fields
      if (isInputField && event.key !== 'Escape') {
        return;
      }

      // Find matching shortcut
      const matchedShortcut = shortcuts.find((shortcut) => {
        // Check context
        if (shortcut.context && shortcut.context !== 'both' && shortcut.context !== currentContext) {
          return false;
        }

        // Check key match (case insensitive for letters)
        const keyMatch =
          event.key.toLowerCase() === shortcut.key.toLowerCase() ||
          event.key === shortcut.key;

        // Check modifiers
        const ctrlMatch = shortcut.ctrl ? event.ctrlKey || event.metaKey : !event.ctrlKey && !event.metaKey;
        const altMatch = shortcut.alt ? event.altKey : !event.altKey;
        const shiftMatch = shortcut.shift ? event.shiftKey : !event.shiftKey;

        return keyMatch && ctrlMatch && altMatch && shiftMatch;
      });

      if (matchedShortcut) {
        if (matchedShortcut.preventDefault !== false) {
          event.preventDefault();
        }
        matchedShortcut.action();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [shortcuts, enabled, currentContext]);
}

// Utility to format shortcut for display
export function formatShortcut(shortcut: ShortcutConfig): string {
  const parts: string[] = [];
  if (shortcut.ctrl) parts.push('Ctrl');
  if (shortcut.alt) parts.push('Alt');
  if (shortcut.shift) parts.push('Shift');
  
  // Format key name
  let keyName = shortcut.key;
  if (keyName.length === 1) {
    keyName = keyName.toUpperCase();
  } else if (keyName.startsWith('F') && !isNaN(parseInt(keyName.slice(1)))) {
    // F-keys are already formatted
  } else {
    // Capitalize first letter
    keyName = keyName.charAt(0).toUpperCase() + keyName.slice(1);
  }
  
  parts.push(keyName);
  return parts.join('+');
}
