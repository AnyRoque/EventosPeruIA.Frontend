// Solo GET de notificaciones con cuentas existentes: no marca ni inserta datos.
import assert from 'node:assert/strict';
import { test } from 'node:test';
const storage=()=>{const data=new Map();return {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)};};
globalThis.sessionStorage=storage();globalThis.localStorage=storage();globalThis.window=new EventTarget();
const {default:api}=await import('../src/api/axios.js');
const {signIn}=await import('../src/api/auth.js');
const {clearSession}=await import('../src/state/session.js');
const {getNotifications,getUnreadCount}=await import('../src/api/notifications.js');
api.defaults.baseURL='http://localhost:5166/api';
await test('Lista y contador requieren sesión',async()=>{
  await assert.rejects(getNotifications(),e=>e.response?.status===401);
  await assert.rejects(getUnreadCount(),e=>e.response?.status===401);
});
await test('Usuarios actuales: listas separadas, pendientes y paginación sin marcar lecturas',async()=>{
  let previous=[];
  for(const correo of ['maria.quispe@gmail.com','lucia.torres@gmail.com']) {
    try {
      await signIn({correo,password:'Prueba123'});
      const all=await getNotifications(), pending=await getNotifications({soloNoLeidas:true}), count=await getUnreadCount();
      assert.equal(all.tamanoPagina,20);assert.equal(all.totalPaginas,Math.ceil(all.total/20));assert.equal(pending.total,count);
      assert.ok(pending.items.every(n=>n.leida===false));
      for(const n of all.items){assert.equal(typeof n.leida,'boolean');assert.equal(typeof n.mensaje,'string');assert.ok(n.fechaCreacion);assert.ok(!previous.includes(n.idNotificacion));}
      assert.deepEqual((await getNotifications({pagina:all.totalPaginas+1})).items,[]);
      const again=await getNotifications();
      for(const n of all.items) assert.equal(again.items.find(x=>x.idNotificacion===n.idNotificacion)?.leida,n.leida);
      previous=all.items.map(n=>n.idNotificacion);
      console.log(`${correo}: ${all.total} avisos, ${count} sin leer`);
    }finally{clearSession();}
  }
});
