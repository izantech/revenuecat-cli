export type OutputFormat = "table" | "json";

export type CliEnvelope<T = unknown> = {
  ok: boolean;
  command: string;
  data?: T;
  warnings?: string[];
  errors?: Array<{
    code: string;
    message: string;
    retryable?: boolean;
    doc_url?: string;
  }>;
};

export function emitResult<T>(
  format: OutputFormat,
  envelope: CliEnvelope<T>,
  options?: {
    tableRows?: Array<Record<string, unknown>>;
    summaryRows?: Array<Record<string, unknown>>;
  }
): void {
  if (format === "json") {
    console.log(JSON.stringify(envelope, null, 2));
    return;
  }

  if (options?.summaryRows && options.summaryRows.length > 0) {
    console.table(options.summaryRows);
  }

  if (options?.tableRows && options.tableRows.length > 0) {
    console.table(options.tableRows);
  } else if (envelope.data && !options?.summaryRows?.length) {
    console.log(JSON.stringify(envelope.data, null, 2));
  }

  if (envelope.warnings && envelope.warnings.length > 0) {
    console.warn("Warnings:");
    for (const warning of envelope.warnings) {
      console.warn(`- ${warning}`);
    }
  }

  if (envelope.errors && envelope.errors.length > 0) {
    console.error("Errors:");
    for (const error of envelope.errors) {
      console.error(`- [${error.code}] ${error.message}`);
      if (error.doc_url) {
        console.error(`  ${error.doc_url}`);
      }
    }
  }
}
