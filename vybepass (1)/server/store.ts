import crypto from 'node:crypto';
import { createSeedState } from './seed.ts';
import type { DatabaseState } from './types.ts';

class StoreManager {
  private state: DatabaseState;
  private lockQueue: Promise<unknown> = Promise.resolve();

  constructor() {
    this.state = createSeedState();
  }

  /**
   * Releases expired inventory reservations atomically before any inventory read/write.
   */
  public sweepExpiredReservations(db: DatabaseState): number {
    const nowIso = new Date().toISOString();
    let releasedCount = 0;

    for (const res of db.reservations) {
      if (res.status === 'ACTIVE' && res.expiresAt <= nowIso) {
        res.status = 'EXPIRED';
        const tt = db.ticketTypes.find((t) => t.id === res.ticketTypeId);
        if (tt) {
          tt.reservedQty = Math.max(0, tt.reservedQty - res.quantity);
        }
        const order = db.orders.find((o) => o.reservationId === res.id);
        if (order && order.status === 'AWAITING_PAYMENT') {
          order.status = 'CANCELLED';
        }
        releasedCount++;
      }
    }
    return releasedCount;
  }

  public async read<T>(fn: (db: DatabaseState) => T): Promise<T> {
    return this.transaction((db) => {
      this.sweepExpiredReservations(db);
      return fn(db);
    });
  }

  public async mutate<T>(fn: (db: DatabaseState) => T): Promise<T> {
    return this.transaction((db) => {
      this.sweepExpiredReservations(db);
      return fn(db);
    });
  }

  private transaction<T>(fn: (db: DatabaseState) => T): Promise<T> {
    const run = this.lockQueue.then(() => fn(this.state));
    this.lockQueue = run.catch(() => undefined);
    return run;
  }
}

export const dbStore = new StoreManager();

export function newId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
}
