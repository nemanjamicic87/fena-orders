import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import pg from 'pg';
const url='postgres://fena:fena_local@127.0.0.1:5434/fena_test';
const db=new pg.Pool({connectionString:url});
const env={...process.env,DATABASE_URL:url,PORT:'3001',EMAIL_FAIL_FIRST:'1'};
const start=file=>spawn(process.execPath,['--import','tsx',file],{env,stdio:'inherit'});
const api=start('src/index.ts'); let worker;
async function stop(p){if(p&&p.exitCode===null){p.kill('SIGTERM');await new Promise(r=>p.once('exit',r));}}
after(async()=>{await stop(worker);await stop(api);await db.end();});
async function request(path,body){const r=await fetch('http://127.0.0.1:3001/api/'+path,body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});return {status:r.status,data:await r.json()};}
async function until(fn,ms=15000){const end=Date.now()+ms;while(Date.now()<end){try{if(await fn())return;}catch{}await sleep(200);}throw Error('Timed out');}
const input=(productId='p1',quantity=1,email='alice@example.com',couponCode)=>({email,couponCode,items:[{productId,quantity}]});
const quote=b=>request('orders/quote',b);const create=b=>request('orders',b);const pay=(id,successful)=>request(`orders/${id}/pay`,{successful});const refund=id=>request(`orders/${id}/refund`,{});
const stock=async id=>(await db.query('SELECT in_stock FROM products WHERE id=$1',[id])).rows[0].in_stock;
await until(async()=> (await request('health')).status===200);
test('UK VAT and general coupon',async()=>{const r=await quote(input('p1',1,undefined,'SAVE10'));assert.equal(r.status,200);assert.equal(r.data.totalMinor,12960);});
test('Ireland VAT and EUR',async()=>{const r=await quote(input('p1',1,'sean@example.com'));assert.equal(r.status,200);assert.equal(r.data.totalMinor,17220);});
test('Category coupon applies only to eligible items',async()=>{const b=input('p2',1,undefined,'TECH15');b.items.push({productId:'p1',quantity:1});const r=await quote(b);assert.equal(r.status,200);assert.equal(r.data.discountMinor,675);});
for(const [name,b,status] of [['expired coupon',input('p1',1,undefined,'OLD20'),400],['unknown customer',input('p1',1,'missing@example.com'),404],['insufficient stock',input('p4'),409],['missing EUR price',input('p6',1,'sean@example.com'),400],['invalid quantity',input('p1',0),400]])test(name,async()=>assert.equal((await quote(b)).status,status));
test('backorder allowed',async()=>assert.equal((await quote(input('p3'))).status,200));
test('reservation, failed payment, concurrent successful payment, durable email retry and refund',async()=>{const before=await stock('p1');const r=await create(input());assert.equal(r.status,201);const id=r.data.id;assert.equal(await stock('p1'),before-1);assert.equal((await pay(id,false)).data.payment_status,'unpaid');const results=await Promise.all([pay(id,true),pay(id,true)]);for(const x of results)assert.equal(x.data.payment_status,'paid');assert.equal((await db.query('SELECT count(*)::int AS n FROM payment_attempts WHERE order_id=$1 AND successful',[id])).rows[0].n,1);worker=start('src/worker.ts');const job=async()=>(await db.query('SELECT * FROM email_jobs WHERE order_id=$1',[id])).rows[0];await until(async()=> (await job())?.attempts===1);await stop(worker);worker=start('src/worker.ts');await until(async()=>Boolean((await job())?.sent_at));assert.equal((await job()).attempts,2);for(const x of await Promise.all([refund(id),refund(id)]))assert.equal(x.data.payment_status,'refunded');assert.equal(await stock('p1'),before);});
test('concurrent orders cannot oversell',async()=>{const before=await stock('p1');const rs=await Promise.all([create(input('p1',before)),create(input('p1',before))]);assert.deepEqual(rs.map(x=>x.status).sort(),[201,409]);assert.equal(await stock('p1'),0);const id=rs.find(x=>x.status===201).data.id;await db.query("UPDATE orders SET created_at=now()-interval '11 minutes',expires_at=now()-interval '1 minute' WHERE id=$1",[id]);await until(async()=> (await request('orders/'+id)).data.payment_status==='expired');assert.equal(await stock('p1'),before);assert.equal((await pay(id,true)).status,409);});
