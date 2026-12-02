// Solo GET y login; no PUT de intereses ni detalle que registre visitas.
import assert from 'node:assert/strict';
import { test } from 'node:test';
const storage=()=>{const m=new Map();return{getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)};};
globalThis.sessionStorage=storage();globalThis.localStorage=storage();globalThis.window=new EventTarget();
const {default:api}=await import('../src/api/axios.js');
const {signIn}=await import('../src/api/auth.js');
const {clearSession}=await import('../src/state/session.js');
const {getRecommendations,getInterestOptions,getMyInterests}=await import('../src/api/recommendations.js');
api.defaults.baseURL='http://localhost:5166/api';
await test('Recomendaciones y ambos catálogos requieren JWT',async()=>{
  for(const get of [getRecommendations,getInterestOptions,getMyInterests])await assert.rejects(get(),e=>e.response?.status===401);
});
await test('Cuentas existentes: motivos reales, máximo seis eventos y sin cambiar intereses',async()=>{
  try{
    for(const correo of ['maria.quispe@gmail.com','lucia.torres@gmail.com']){
      await signIn({correo,password:'Prueba123'});
      const options=await getInterestOptions(), before=await getMyInterests(), result=await getRecommendations();
      assert.ok(options.length>0);assert.equal(typeof result.tieneIntereses,'boolean');assert.equal(result.tieneIntereses,before.length>0);
      assert.ok(result.eventos.length<=6);assert.equal(new Set(result.eventos.map(e=>e.id)).size,result.eventos.length);
      for(const event of result.eventos){assert.ok(event.motivo);assert.ok(event.cupos>0);assert.ok(new Date(event.fecha)>new Date());assert.ok(event.titulo);}
      assert.deepEqual(await getMyInterests(),before);
      console.log(`${correo}: ${before.length} intereses, ${result.eventos.length} eventos; popular=${result.esPopular}`);
    }
  }finally{clearSession();}
});
