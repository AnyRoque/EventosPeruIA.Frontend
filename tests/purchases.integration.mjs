// Solo lecturas reales: no POST Compra, no detalle de evento que registre visitas.
import assert from 'node:assert/strict';
import { test } from 'node:test';
const storage=()=>{const m=new Map();return{getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)};};
globalThis.sessionStorage=storage();globalThis.localStorage=storage();globalThis.window=new EventTarget();
const {default:api}=await import('../src/api/axios.js');
const {signIn}=await import('../src/api/auth.js');
const {clearSession}=await import('../src/state/session.js');
const {getMyTickets,getPurchase,getTicketPdf,getPurchasePdf}=await import('../src/api/purchases.js');
api.defaults.baseURL='http://localhost:5166/api';
await test('Entradas y PDF requieren sesión',async()=>{
  await assert.rejects(getMyTickets(),e=>e.response?.status===401);
  await assert.rejects(getTicketPdf(1),/sesión/);
});
await test('Entradas existentes, PDF real y aislamiento entre cuentas',async()=>{
  try {
    await signIn({correo:'maria.quispe@gmail.com',password:'Prueba123'});
    const tickets=await getMyTickets(); assert.ok(tickets.length>0,'Se necesitan entradas existentes de María');
    const ticket=tickets[0], purchaseId=Number(ticket.numeroCompra.replace('EP-',''));
    assert.ok(ticket.codigoEntrada);assert.equal(typeof ticket.eventoCancelado,'boolean');
    const order=await getPurchase(purchaseId);assert.ok(order.entradas.some(e=>e.idEntrada===ticket.idEntrada));
    for(const blob of [await getTicketPdf(ticket.idEntrada),await getPurchasePdf(purchaseId)]){
      assert.ok(blob.size>1000);assert.equal(await blob.slice(0,5).text(),'%PDF-');
    }
    assert.deepEqual((await getMyTickets()).map(t=>[t.idEntrada,t.estado]),tickets.map(t=>[t.idEntrada,t.estado]));
    await signIn({correo:'lucia.torres@gmail.com',password:'Prueba123'});
    assert.ok((await getMyTickets()).every(t=>!tickets.some(other=>other.idEntrada===t.idEntrada)));
    await assert.rejects(getPurchase(purchaseId),e=>e.response?.status===404);
    await assert.rejects(getTicketPdf(ticket.idEntrada),/Entrada no encontrada/);
    console.log(`María: ${tickets.length} entradas; PDF individual/compra y propiedad verificados, sin escrituras.`);
  }finally{clearSession();}
});
