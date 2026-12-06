import pg from 'pg';
export const pool = new pg.Pool({connectionString: process.env.DATABASE_URL ?? 'postgres://fena:fena_local@localhost:5433/fena'});
export async function tx<T>(fn: (db: pg.PoolClient)=>Promise<T>): Promise<T> {
 const db=await pool.connect();
 try { await db.query('BEGIN'); const result=await fn(db); await db.query('COMMIT'); return result; }
 catch(e){ await db.query('ROLLBACK'); throw e; } finally {db.release();}
}
