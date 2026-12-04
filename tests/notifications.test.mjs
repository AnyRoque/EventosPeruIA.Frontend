import assert from 'node:assert/strict';
import { test } from 'node:test';
const storage = () => { const data=new Map(); return {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)}; };
globalThis.sessionStorage=storage();globalThis.localStorage=storage();globalThis.window=new EventTarget();
const {default:api}=await import('../src/api/axios.js');
const {saveSession,clearSession}=await import('../src/state/session.js');
const {getNotifications,markNotificationRead,markAllNotificationsRead}=await import('../src/api/notifications.js');
const {unreadCount,counterError,refreshNotificationCount}=await import('../src/state/notifications.js');
const original=api.defaults.adapter;
const login = id => saveSession({correo:`persona${id}@example.test`,idUsuario:id,token:`${id}.${Buffer.from(JSON.stringify({exp:Math.floor(Date.now()/1000)+3600})).toString('base64url')}.test`,roles:['Asistente']},true);
const response=(config,data)=>({data,status:200,statusText:'OK',headers:{},config});
await test('Lista y marcado usan parámetros y rutas correctos sin escribir en BD',async()=>{
  const calls=[];login(1);
  api.defaults.adapter=async config=>{calls.push(config);return response(config,config.method==='get'?{items:[],total:0,pagina:2,totalPaginas:0}:{mensaje:'OK',datos:null});};
  try {
    await getNotifications({pagina:2,soloNoLeidas:true});await markNotificationRead(42);await markAllNotificationsRead();
    assert.deepEqual(calls.map(c=>[c.method,c.url]),[['get','/Notificacion'],['patch','/Notificacion/42/leer'],['patch','/Notificacion/leer-todas']]);
    assert.deepEqual(calls[0].params,{pagina:2,soloNoLeidas:true});assert.ok(calls.every(c=>c.headers.Authorization.startsWith('Bearer ')));
  }finally{api.defaults.adapter=original;clearSession();}
});
await test('Contador real, error desconocido y recuperación: no inventar cero',async()=>{
  login(1);
  try {
    api.defaults.adapter=async c=>response(c,{noLeidas:4});await refreshNotificationCount();assert.equal(unreadCount.value,4);
    api.defaults.adapter=async()=>{throw new Error('Sin conexión');};await refreshNotificationCount();assert.equal(unreadCount.value,null);assert.match(counterError.value,/Sin conexión/);
    api.defaults.adapter=async c=>response(c,{noLeidas:0});await refreshNotificationCount();assert.equal(unreadCount.value,0);assert.equal(counterError.value,'');
    clearSession();assert.equal(unreadCount.value,null);
  }finally{api.defaults.adapter=original;clearSession();}
});
await test('Respuesta tardía de otra cuenta no contamina la campana',async()=>{
  login(1);let finish;
  api.defaults.adapter=config=>new Promise(resolve=>{finish=()=>resolve(response(config,{noLeidas:99}));});
  try {
    const pending=refreshNotificationCount();await new Promise(resolve=>setImmediate(resolve));
    login(2);assert.equal(unreadCount.value,null);
    api.defaults.adapter=async c=>response(c,{noLeidas:2});await refreshNotificationCount();
    finish();await pending;assert.equal(unreadCount.value,2);
  }finally{api.defaults.adapter=original;clearSession();}
});
await test('Marcado rechazado conserva contador y propaga error',async()=>{
  login(1);
  try {
    api.defaults.adapter=async c=>response(c,{noLeidas:3});await refreshNotificationCount();
    api.defaults.adapter=async()=>{throw {response:{status:404,data:{mensaje:'Notificación no encontrada.'}}};};
    await assert.rejects(markNotificationRead(999),e=>e.response.status===404);assert.equal(unreadCount.value,3);
  }finally{api.defaults.adapter=original;clearSession();}
});
