/** Shared API contracts between the client and the server. */

/** Response body of `GET /api/health`. */
export interface HealthResponse {
  status: 'ok';
  /** ISO-8601 timestamp of when the response was generated. */
  timestamp: string;
  /** Seconds the server process has been running. */
  uptimeSeconds: number;
}
