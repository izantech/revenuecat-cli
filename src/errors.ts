export class CliError extends Error {
  readonly code: string;
  readonly exitCode: number;
  readonly details?: Record<string, unknown>;

  constructor(message: string, options?: { code?: string; exitCode?: number; details?: Record<string, unknown> }) {
    super(message);
    this.name = "CliError";
    this.code = options?.code ?? "cli_error";
    this.exitCode = options?.exitCode ?? 1;
    this.details = options?.details;
  }
}

export function asErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }

  return String(error);
}
