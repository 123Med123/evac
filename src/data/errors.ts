export type DataErrorCode = "NOT_FOUND" | "NETWORK" | "RATE_LIMITED" | "EMPTY_AREA" | "ABORTED";

export class DataError extends Error {
  constructor(public readonly code: DataErrorCode, message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "DataError";
  }
}

export function checkAbort(signal?: AbortSignal): void {
  if (signal?.aborted) throw new DataError("ABORTED", "The map request was cancelled.", { cause: signal.reason });
}

export function asDataError(error: unknown, networkMessage: string, signal?: AbortSignal): DataError {
  checkAbort(signal);
  if (error instanceof DataError) return error;
  if (error instanceof Error && error.name === "AbortError") {
    return new DataError("ABORTED", "The map request was cancelled.", { cause: error });
  }
  return new DataError("NETWORK", networkMessage, { cause: error });
}

export function wait(ms: number, signal?: AbortSignal): Promise<void> {
  checkAbort(signal);
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", cancel);
      resolve();
    }, ms);
    function cancel(): void {
      clearTimeout(timer);
      signal?.removeEventListener("abort", cancel);
      reject(new DataError("ABORTED", "The map request was cancelled.", { cause: signal?.reason }));
    }
    signal?.addEventListener("abort", cancel, { once: true });
  });
}
