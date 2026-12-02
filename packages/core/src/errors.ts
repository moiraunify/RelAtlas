import type { MutationReceipt } from '@relatlas/contracts';

export class RelAtlasError extends Error {
  constructor(public code: string, message: string, public statusCode = 400, public receipt?: MutationReceipt) { super(message); }
}
