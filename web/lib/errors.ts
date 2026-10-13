// STAGE 6 NETWORK RELIABILITY — STRUCTURED SUBMISSION ERRORS
export type SubmissionErrorKind =
  | "NETWORK_UNAVAILABLE"
  | "HTTP_ERROR"
  | "TIMEOUT"
  | "UNKNOWN";

export class ReportSubmissionError extends Error {
  kind: SubmissionErrorKind;
  statusCode?: number;

  constructor(message: string, kind: SubmissionErrorKind, statusCode?: number) {
    super(message);
    this.name = "ReportSubmissionError";
    this.kind = kind;
    this.statusCode = statusCode;
  }
}
