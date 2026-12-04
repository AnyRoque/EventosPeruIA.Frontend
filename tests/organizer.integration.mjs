// Solo lectura con cuentas existentes. Detalles propios: no insertan visitas.
import assert from 'node:assert/strict';
import { test } from 'node:test';
const storage=()=>{const data=new Map();return {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)};};
globalThis.sessionStorage=storage();globalThis.localStorage=storage();globalThis.window=new EventTarget();
const {default:api}=await import('../src/api/axios.js');
const {signIn}=await import('../src/api/auth.js');
const {clearSession}=await import('../src/state/session.js');
const {getMyEvents,getCancellationSummary}=await import('../src/api/organizer.js');
const {getEventDetail}=await import('../src/api/events.js');
api.defaults.baseURL='http://localhost:5166/api';
await test('Mis eventos requiere sesión y rol Organizador',async()=>{
  await assert.rejects(getMyEvents(),e=>e.response?.status===401);
  try{await signIn({correo:'maria.quispe@gmail.com',password:'Prueba123'});await assert.rejects(getMyEvents(),e=>e.response?.status===403);}finally{clearSession();}
});
await test('Organizador consulta sus eventos, borrador propio y resumen sin modificar datos',async()=>{
  try{
    await signIn({correo:'lucia.torres@gmail.com',password:'Prueba123'});
    const rows=await getMyEvents();assert.ok(rows.length>0);
    for(const row of rows){assert.equal(typeof row.puedeEditar,'boolean');assert.equal(typeof row.puedeCancelar,'boolean');assert.ok(row.entradasVendidas<=row.aforoMaximo);}
    const draft=rows.find(e=>e.estado==='Borrador');assert.ok(draft,'El seed debe tener el borrador de Lucía.');
    const detail=await getEventDetail(draft.idEvento);assert.equal(detail.id,draft.idEvento);assert.equal(detail.estado,'Borrador');
    const cancellable=rows.find(e=>e.puedeCancelar);assert.ok(cancellable,'Se requiere un evento propio cancelable del seed.');
    const summary=await getCancellationSummary(cancellable.idEvento);assert.equal(summary.idEvento,cancellable.idEvento);assert.equal(summary.entradasVendidas,cancellable.entradasVendidas);assert.ok(summary.montoADevolver>=0);
    assert.deepEqual(await getMyEvents(),rows);
  }finally{clearSession();}
});
