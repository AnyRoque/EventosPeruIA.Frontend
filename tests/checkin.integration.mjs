// Consultas y login con datos existentes. Nunca POST CheckIn/validar.
import assert from 'node:assert/strict';
import { test } from 'node:test';
const storage=()=>{const m=new Map();return{getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)};};
globalThis.sessionStorage=storage();globalThis.localStorage=storage();globalThis.window=new EventTarget();
const {default:api}=await import('../src/api/axios.js');
const {signIn}=await import('../src/api/auth.js');
const {clearSession}=await import('../src/state/session.js');
const {getCheckInEvents,getCheckInSummary}=await import('../src/api/checkin.js');
api.defaults.baseURL='http://localhost:5166/api';
await test('Check-in rechaza anónimo/asistente y restringe resumen a organizador propietario',async()=>{
  await assert.rejects(getCheckInEvents(),e=>e.response?.status===401);
  try {
    await signIn({correo:'maria.quispe@gmail.com',password:'Prueba123'});await assert.rejects(getCheckInEvents(),e=>e.response?.status===403);
    clearSession();await signIn({correo:'carlos.mendoza@gmail.com',password:'Prueba123'});const {data:otherEvents}=await api.get('/Evento/mis-eventos');
    clearSession();await signIn({correo:'lucia.torres@gmail.com',password:'Prueba123'});
    if(otherEvents.length)await assert.rejects(getCheckInSummary(otherEvents[0].idEvento),e=>e.response?.status===403);
  } finally {clearSession();}
});
await test('Organizador consulta eventos del día y resumen sin consumir entradas',async()=>{
  try {
    await signIn({correo:'lucia.torres@gmail.com',password:'Prueba123'});
    const events=await getCheckInEvents();const {data:own}=await api.get('/Evento/mis-eventos');
    assert.ok(events.every(event=>own.some(item=>item.idEvento===event.idEvento)));
    if(own.length){const first=await getCheckInSummary(own[0].idEvento);assert.equal(first.idEvento,own[0].idEvento);assert.ok(first.ingresados>=0);assert.ok(first.vendidas>=first.ingresados);assert.deepEqual(await getCheckInSummary(own[0].idEvento),first);}
    console.log(`Eventos disponibles para check-in hoy: ${events.length}.`);
  } finally {clearSession();}
});
