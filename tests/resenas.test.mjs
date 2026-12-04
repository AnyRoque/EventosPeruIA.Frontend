import assert from 'node:assert/strict';
import { test } from 'node:test';
const storage = () => { const data=new Map(); return {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)}; };
globalThis.sessionStorage=storage();globalThis.localStorage=storage();globalThis.window=new EventTarget();
const {default:api}=await import('../src/api/axios.js');
const {saveSession,clearSession}=await import('../src/state/session.js');
const {getResenas,crearResena,editarResena,eliminarResena}=await import('../src/api/resenas.js');
const original=api.defaults.adapter;
const login = id => saveSession({correo:`persona${id}@example.test`,idUsuario:id,token:`${id}.${Buffer.from(JSON.stringify({exp:Math.floor(Date.now()/1000)+3600})).toString('base64url')}.test`,roles:['Asistente']},true);
const response=(config,data)=>({data,status:200,statusText:'OK',headers:{},config});

await test('US-12: rutas, cuerpos y token correctos sin escribir en BD',async()=>{
  const calls=[];login(4);
  api.defaults.adapter=async config=>{calls.push(config);return response(config,config.method==='get'
    ?{mensaje:'OK',datos:{promedioCalificacion:4.5,totalResenas:2,resenas:[]}}:{mensaje:'Gracias por tu reseña',datos:null});};
  try {
    const resumen=await getResenas(9);assert.equal(resumen.totalResenas,2);
    await crearResena({idEvento:9,calificacion:5,comentario:'  Muy buena charla de finanzas  '});
    await editarResena(7,{calificacion:4,comentario:'Buena charla, empezó tarde'});
    await eliminarResena(7);
    assert.deepEqual(calls.map(c=>[c.method,c.url]),[['get','/Resena/evento/9'],['post','/Resena'],['put','/Resena/7'],['delete','/Resena/7']]);
    assert.deepEqual(JSON.parse(calls[1].data),{idEvento:9,calificacion:5,comentario:'Muy buena charla de finanzas'});
    assert.equal(calls[0].headers.Authorization,undefined);
    assert.ok(calls.slice(1).every(c=>c.headers.Authorization.startsWith('Bearer ')));
  }finally{api.defaults.adapter=original;clearSession();}
});

await test('US-12: respuesta inválida no se muestra como lista vacía',async()=>{
  api.defaults.adapter=async c=>response(c,{mensaje:'OK',datos:null});
  try { await assert.rejects(()=>getResenas(9),/No se pudieron leer/); }
  finally{api.defaults.adapter=original;}
});
