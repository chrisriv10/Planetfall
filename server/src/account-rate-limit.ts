/** Only stable, bounded retry metadata crosses the account gateway. */
export class AccountRateLimitError extends Error {
  readonly seconds: number;

  constructor(readonly source: "planetfall" | "provider", retryAfter: string | number | null) {
    super("Account request rate limited");
    const value = String(retryAfter ?? "");
    const seconds = /^\d{1,6}$/.test(value) ? Number(value) : 60;
    this.seconds = Math.min(3600, Math.max(1, seconds));
  }
}
