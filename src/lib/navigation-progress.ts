/**
 * Tiny pub/sub for the global page loader. `startNavigation()` is called when a navigation begins
 * (link click, month change, tab/toggle, programmatic push) and the UI finishes it when the URL
 * actually changes. Client-only; safe to import anywhere.
 */
type Listener = (pending: boolean) => void;

const listeners = new Set<Listener>();
let pending = false;

function emit() {
  for (const l of listeners) l(pending);
}

export function startNavigation() {
  if (pending) return;
  pending = true;
  emit();
}

export function finishNavigation() {
  if (!pending) return;
  pending = false;
  emit();
}

export function isNavigationPending() {
  return pending;
}

export function subscribeNavigation(listener: Listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
