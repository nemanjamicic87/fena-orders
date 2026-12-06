import { pool, tx } from './db.js';
import { expire } from './orders.js';
import { setTimeout as sleep } from 'node:timers/promises';

let stopping = false;
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.on(signal, () => { stopping = true; });

// One order per transaction keeps locks short and permits parallel workers.
async function expireOne(): Promise<boolean> {
  return tx(async db => {
    const { rows: [order] } = await db.query(`SELECT * FROM orders
      WHERE payment_status = 'unpaid' AND expires_at <= clock_timestamp()
      ORDER BY expires_at, id LIMIT 1 FOR UPDATE SKIP LOCKED`);
    if (!order) return false;
    await expire(db, order);
    console.log('Expired order', order.id);
    return true;
  });
}

async function emailOne(): Promise<boolean> {
  return tx(async db => {
    const { rows: [job] } = await db.query(`SELECT j.*, o.customer_email, o.currency,
      o.subtotal_minor, o.discount_minor,
      o.vat_minor, o.total_minor FROM email_jobs j
      JOIN orders o ON o.id = j.order_id
      WHERE j.sent_at IS NULL AND j.next_attempt_at <= clock_timestamp()
      ORDER BY j.next_attempt_at, j.id LIMIT 1 FOR UPDATE OF j SKIP LOCKED`);
    if (!job) return false;
    const attempt = job.attempts + 1;
    // Deterministic failure injection for demonstrating durable retries.
    if (process.env.EMAIL_FAIL_FIRST === '1' && attempt === 1) {
      await db.query(`UPDATE email_jobs SET attempts=$2, last_error=$3,
        next_attempt_at=clock_timestamp()+interval '5 seconds' WHERE id=$1`,
        [job.id, attempt, 'Simulated email failure']);
      console.log('Email retry scheduled', job.order_id);
    } else {
      // Simulation only. A real provider should receive job.id as an idempotency key.
      const { rows: items } = await db.query(
        `SELECT product_name, quantity, unit_price_minor
         FROM order_items WHERE order_id=$1
         ORDER BY product_id`,
        [job.order_id]
      );

      console.log(
        'Simulated confirmation email',
        job.order_id,
        'job',
        job.id,
        JSON.stringify({
          to: job.customer_email,
          subject: 'Order confirmation',
          orderId: job.order_id,
          currency: job.currency,
          items,
          subtotalMinor: job.subtotal_minor,
          discountMinor: job.discount_minor,
          vatMinor: job.vat_minor,
          totalMinor: job.total_minor
        })
      );
      await db.query(`UPDATE email_jobs SET attempts=$2, sent_at=clock_timestamp(),
        last_error=NULL WHERE id=$1`, [job.id, attempt]);
    }
    return true;
  });
}

async function loop(name: string, work: () => Promise<boolean>) {
  while (!stopping) {
    try { if (!(await work())) await sleep(1000); }
    catch (error) { console.error(name, error); await sleep(2000); }
  }
}
console.log('Worker started');
await Promise.all([loop('expiry', expireOne), loop('email', emailOne)]);
await pool.end();
