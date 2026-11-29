import { AsyncLocalStorage } from "node:async_hooks";
import { randomUUID } from "node:crypto";
const asyncLocalStorage = new AsyncLocalStorage();
export const getStore = () => asyncLocalStorage.getStore();
export const getCorrelationId = () => getStore()?.correlationId;
export const getRequestId = () => getStore()?.requestId;
export const runWithContext = (context, callback) => {
    const store = {
        correlationId: context.correlationId || randomUUID(),
        requestId: context.requestId || randomUUID(),
        service: context.service || "utils",
        ...(context.userId !== undefined ? { userId: context.userId } : {}),
        ...(context.role !== undefined ? { role: context.role } : {}),
    };
    return asyncLocalStorage.run(store, callback);
};
