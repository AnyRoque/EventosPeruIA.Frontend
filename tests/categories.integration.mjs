// Solo login y GET sobre cuentas/categorías existentes: nunca escrituras.
import assert from 'node:assert/strict';
import { test } from 'node:test';
const storage=()=>{const m=new Map();return{getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)};};
globalThis.sessionStorage=storage();globalThis.localStorage=storage();globalThis.window=new EventTarget();
const {default:api}=await import('../src/api/axios.js');
const {signIn}=await import('../src/api/auth.js');
const {clearSession}=await import('../src/state/session.js');
const {getAdminCategories}=await import('../src/api/categories.js');
api.defaults.baseURL='http://localhost:5166/api';
await test('Categorías admin exige autenticación y rol',async()=>{
  await assert.rejects(getAdminCategories(),e=>e.response?.status===401);
  try { await signIn({correo:'maria.quispe@gmail.com',password:'Prueba123'});await assert.rejects(getAdminCategories(),e=>e.response?.status===403); } finally {clearSession();}
});
await test('Administrador lee categorías reales coherentes con catálogo público',async()=>{
  try {
    await signIn({correo:'admin@eventosperu.pe',password:'Prueba123'});
    const all=await getAdminCategories();
    for(const row of all){assert.ok(Number.isInteger(row.idCategoria));assert.equal(typeof row.nombre,'string');assert.ok(['Activa','Inactiva'].includes(row.estado));assert.ok(Number.isInteger(row.cantidadEventos)&&row.cantidadEventos>=0);}
    const {data:publicRows}=await api.get('/Categoria');
    assert.deepEqual(all.filter(r=>r.estado==='Activa').map(r=>r.idCategoria).sort(),publicRows.map(r=>r.idCategoria).sort());
    assert.deepEqual(await getAdminCategories(),all);
    console.log(`Categorías: ${all.length}; activas: ${publicRows.length}.`);
  } finally {clearSession();}
});
