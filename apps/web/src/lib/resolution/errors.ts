export class ResolutionError extends Error {
  constructor(
    message: string,
    readonly code: "not_found" | "already_linked" | "invalid",
  ) {
    super(message);
  }
}