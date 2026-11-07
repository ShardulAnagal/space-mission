/** Counts collected coins. Each coin id can only be collected once. */
export class CoinTracker {
  private readonly ids: ReadonlySet<string>;
  private readonly collectedIds = new Set<string>();

  constructor(coinIds: Iterable<string>) {
    this.ids = new Set(coinIds);
  }

  /** Marks a coin collected. Returns true only the first time a known coin is collected. */
  collect(id: string): boolean {
    if (!this.ids.has(id) || this.collectedIds.has(id)) return false;
    this.collectedIds.add(id);
    return true;
  }

  has(id: string): boolean {
    return this.collectedIds.has(id);
  }

  /** Ids of the collected coins, in collection order (sent to the server with a run). */
  collectedIdList(): string[] {
    return [...this.collectedIds];
  }

  get collected(): number {
    return this.collectedIds.size;
  }

  get total(): number {
    return this.ids.size;
  }

  get allCollected(): boolean {
    return this.total > 0 && this.collected === this.total;
  }
}
