/**
 * Combines abort signals, like `AbortSignal.any`, which Chrome before 116 and Safari before
 * 17.4 lack. Call `dispose` when the work ends so long-lived inputs drop their listeners.
 */
export function combineAbortSignals(signals: readonly AbortSignal[]): {
  signal: AbortSignal;
  dispose: () => void;
} {
  const controller = new AbortController();
  const listeners: Array<() => void> = [];
  const dispose = () => {
    for (const remove of listeners.splice(0)) remove();
  };
  for (const input of signals) {
    if (input.aborted) {
      dispose();
      controller.abort(input.reason);
      break;
    }
    const abort = () => {
      dispose();
      controller.abort(input.reason);
    };
    input.addEventListener('abort', abort);
    listeners.push(() => input.removeEventListener('abort', abort));
  }
  return { signal: controller.signal, dispose };
}
