export class RelAtlasError extends Error {
  constructor(public code: string, message: string, public statusCode = 400) { super(message); }
}
