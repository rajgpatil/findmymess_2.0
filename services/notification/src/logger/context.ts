import { AsyncLocalStorage } from "node:async_hooks";
import { randomUUID } from "node:crypto";

export interface RequestStore {
  correlationId: string;
  requestId: string;
  service: string;
  userId?: string | undefined;
  role?: string | undefined;
}

const asyncLocalStorage = new AsyncLocalStorage<RequestStore>();

export const getStore = (): RequestStore | undefined => asyncLocalStorage.getStore();

export const getCorrelationId = (): string | undefined => getStore()?.correlationId;

export const getRequestId = (): string | undefined => getStore()?.requestId;

export const runWithContext = <T>(
  context: Partial<RequestStore>,
  callback: () => Promise<T> | T,
): Promise<T> | T => {
  const store: RequestStore = {
    correlationId: context.correlationId || randomUUID(),
    requestId: context.requestId || randomUUID(),
    service: context.service || "notification",
    ...(context.userId !== undefined ? { userId: context.userId } : {}),
    ...(context.role !== undefined ? { role: context.role } : {}),
  };
  return asyncLocalStorage.run(store, callback);
};
