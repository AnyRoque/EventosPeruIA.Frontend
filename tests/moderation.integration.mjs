// Solo GET y login con cuentas existentes, nunca PATCH ni detalle de evento.
import assert from 'node:assert/strict';
import { test } from 'node:test';
const storage=()=>{const m=new Map();return{getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)};};
globalThis.sessionStorage=storage();globalThis.localStorage=storage();globalThis.window=new EventTarget();
const {default:api}=await import('../src/api/axios.js');
const {signIn}=await import('../src/api/auth.js');
const {clearSession,canAdminister,session}=await import('../src/state/session.js');
const {getModeration,allowedActions}=await import('../src/api/moderation.js');
api.defaults.baseURL='http://localhost:5166/api';
await test('Moderación rechaza anónimo y asistente',async()=>{
  for(const kind of ['eventos','usuarios','resenas','historial'])await assert.rejects(getModeration(kind),e=>e.response?.status===401);
  try{await signIn({correo:'maria.quispe@gmail.com',password:'Prueba123'});assert.equal(canAdminister.value,false);
    for(const kind of ['eventos','usuarios','resenas','historial'])await assert.rejects(getModeration(kind),e=>e.response?.status===403);
  }finally{clearSession();}
});
await test('Historial real: fechas inclusivas, acción y paginación sin escribir',async()=>{
  try {
    await signIn({correo:'admin@eventosperu.pe',password:'Prueba123'});
    const all=await getModeration('historial');assert.equal(all.tamanoPagina,20);assert.equal(all.totalPaginas,Math.ceil(all.total/20));
    assert.deepEqual((await getModeration('historial',{pagina:all.totalPaginas+1})).items,[]);
    for(const row of all.items) { assert.ok(Number.isInteger(row.idModeracion));assert.equal(typeof row.motivo,'string');assert.equal(typeof row.administrador,'string'); }
    if(all.items.length) {
      const row=all.items[0],day=row.fechaAccion.slice(0,10);
      const filtered=await getModeration('historial',{accion:row.accion,desde:day,hasta:day});
      assert.ok(filtered.items.some(i=>i.idModeracion===row.idModeracion));
      assert.ok(filtered.items.every(i=>i.accion===row.accion&&i.fechaAccion.slice(0,10)===day));
      const until=await getModeration('historial',{hasta:day});assert.ok(until.items.every(i=>i.fechaAccion.slice(0,10)<=day));
    }
    assert.deepEqual((await getModeration('historial')).items,all.items);
    console.log(`historial: ${all.total} acciones existentes.`);
  } finally { clearSession(); }
});
await test('Admin consulta datos existentes, búsqueda, filtros y paginación sin modificarlos',async()=>{
  try{
    await signIn({correo:'admin@eventosperu.pe',password:'Prueba123'});assert.equal(canAdminister.value,true);
    for(const [kind,status] of [['eventos','Suspendido'],['usuarios','Activo'],['resenas','Visible']]){
      const all=await getModeration(kind);assert.equal(all.tamanoPagina,20);assert.equal(all.totalPaginas,Math.ceil(all.total/20));
      const filtered=await getModeration(kind,{estado:status});assert.ok(filtered.items.every(i=>i.estado===status));
      assert.deepEqual((await getModeration(kind,{buscar:'sin-coincidencia-4c78a'})).items,[]);
      assert.deepEqual((await getModeration(kind,{pagina:all.totalPaginas+1})).items,[]);
      assert.deepEqual((await getModeration(kind)).items,all.items);
      if(kind==='resenas') {
        const hidden=await getModeration(kind,{estado:'Oculta'});
        assert.ok(hidden.items.every(i=>i.estado==='Oculta'));
        assert.equal(filtered.total+hidden.total,all.total);
        for(const row of all.items) {
          assert.ok(Number.isInteger(row.idResena));assert.equal(typeof row.comentario,'string');
          assert.equal(allowedActions(kind,row).hide,row.estado==='Visible');
        }
        if(all.items.length) {
          const name=all.items[0].evento;
          const search=await getModeration(kind,{buscar:name});
          assert.ok(search.items.some(i=>i.idResena===all.items[0].idResena));
        }
      }
      if(kind==='eventos')assert.ok(all.items.every(i=>typeof i.puedeSuspender==='boolean'&&typeof i.puedeReactivar==='boolean'));
      console.log(`${kind}: ${all.total} registros; ${filtered.total} en estado ${status}.`);
    }
    const own=await getModeration('usuarios',{buscar:'admin@eventosperu.pe'});assert.ok(own.items.length);
    assert.equal(allowedActions('usuarios',own.items.find(i=>i.idUsuario===session.value.idUsuario),session.value.idUsuario).suspend,false);
  }finally{clearSession();}
});
