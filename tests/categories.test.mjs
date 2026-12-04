import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createServer } from 'node:http';
const storage=()=>{const m=new Map();return{getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)};};
globalThis.sessionStorage=storage();globalThis.localStorage=storage();globalThis.window=new EventTarget();
const {default:api}=await import('../src/api/axios.js');
const {saveSession,clearSession}=await import('../src/state/session.js');
const {categoryError,changeCategoryStatus}=await import('../src/api/categories.js');
const {createCategoriesState}=await import('../src/state/categories.js');
const login=(id=1,roles=['Administrador'])=>saveSession({idUsuario:id,correo:'admin@example.test',roles,token:`${id}.${Buffer.from(JSON.stringify({exp:Date.now()/1000+3600})).toString('base64url')}.test`},true);
await test('Categorías: validación recortada y confirmación obligatoria',async()=>{
  for(const nombre of ['','  ','ab','a'.repeat(81)])assert.ok(categoryError({nombre}));
  assert.equal(categoryError({nombre:'  Arte  ',descripcion:' '}),'');
  assert.ok(categoryError({nombre:'Arte',descripcion:'a'.repeat(251)}));
  await assert.rejects(changeCategoryStatus(1,'desactivar'),/Confirma/);
  await assert.rejects(changeCategoryStatus(1,'borrar',true),/inválida/);
});
await test('HTTP simulado: crear, editar, duplicados, última activa y fallo después de guardar',async()=>{
  let rows=[{idCategoria:1,nombre:'Música',descripcion:null,estado:'Activa',cantidadEventos:2},{idCategoria:2,nombre:'Arte',descripcion:null,estado:'Activa',cantidadEventos:0}],failCreate=false,rejectDeactivate=false;
  const calls=[];
  const server=createServer(async(req,res)=>{
    const url=new URL(req.url,'http://localhost');let raw='';for await(const c of req)raw+=c;
    const body=raw?JSON.parse(raw):null;calls.push({method:req.method,path:url.pathname,params:Object.fromEntries(url.searchParams),body,auth:req.headers.authorization});
    const json=(code,data)=>{res.writeHead(code,{'Content-Type':'application/json'});res.end(JSON.stringify(data));};
    if(req.method==='GET'&&url.pathname==='/Categoria/admin')return json(200,rows);
    const id=Number(url.pathname.split('/')[2]),row=rows.find(r=>r.idCategoria===id);
    if(req.method==='POST'||req.method==='PUT') {
      if(rows.some(r=>r.nombre===body.nombre&&r.idCategoria!==id))return json(400,{mensaje:'Ya existe una categoría con ese nombre.'});
      if(req.method==='POST'){rows.push({idCategoria:rows.length+1,...body,estado:'Activa',cantidadEventos:0});if(failCreate)return json(500,{mensaje:'Respuesta perdida después de guardar.'});}
      else Object.assign(row,body);
      return json(req.method==='POST'?201:200,{mensaje:'Categoría guardada.'});
    }
    if(req.method==='PATCH'&&url.pathname.endsWith('/desactivar')) {
      if(rejectDeactivate)return json(400,{mensaje:'Debe existir al menos una categoría activa.'});
      if(url.searchParams.get('confirmar')!=='true')return json(409,{mensaje:'Requiere confirmación.'});
      row.estado='Inactiva';return json(200,{mensaje:'Categoría desactivada.'});
    }
    if(req.method==='PATCH'&&url.pathname.endsWith('/reactivar')){row.estado='Activa';return json(200,{mensaje:'Categoría reactivada.'});}
    json(501,{mensaje:'Fuera del contrato simulado.'});
  });
  await new Promise(r=>server.listen(0,'127.0.0.1',r));api.defaults.baseURL=`http://127.0.0.1:${server.address().port}`;login();const model=createCategoriesState();
  try {
    await model.load();assert.equal(model.state.items.length,2);
    assert.equal(await model.save(null,{nombre:'a'}),false);assert.equal(await model.change(model.state.items[0],'desactivar'),false);assert.equal(calls.length,1);
    assert.equal(await model.save(null,{nombre:'  Teatro  ',descripcion:' Escena '}),true);assert.equal(model.state.items.length,3);
    assert.deepEqual(calls.find(c=>c.method==='POST').body,{nombre:'Teatro',descripcion:'Escena'});
    assert.equal(await model.save(3,{nombre:'Teatro nuevo',descripcion:''}),true);assert.equal(model.state.items[2].nombre,'Teatro nuevo');
    assert.equal(await model.save(3,{nombre:'Arte'}),false);assert.match(model.state.actionError,/Ya existe/);assert.equal(model.state.success,'');
    const active=model.state.items[0];assert.equal(await model.change(active,'desactivar',true),true);assert.equal(model.state.items[0].estado,'Inactiva');
    assert.equal(await model.change(model.state.items[0],'reactivar',true),true);
    rejectDeactivate=true;assert.equal(await model.change(model.state.items[0],'desactivar',true),false);assert.match(model.state.actionError,/al menos una/);assert.equal(model.state.items[0].estado,'Activa');rejectDeactivate=false;
    failCreate=true;assert.equal(await model.save(null,{nombre:'Nueva incierta'}),false);assert.equal(model.state.items.length,4);assert.equal(model.state.success,'');assert.match(model.state.actionError,/Revisa la lista/);
    assert.equal(calls.filter(c=>c.method==='POST').length,2);
    rows=rows.map((r,i)=>({...r,estado:i===0?'Activa':'Inactiva'}));await model.load();const before=calls.length;
    assert.equal(await model.change(model.state.items[0],'desactivar',true),false);assert.equal(calls.length,before);
    assert.ok(calls.every(c=>c.auth.startsWith('Bearer ')));
    assert.ok(calls.filter(c=>c.path.endsWith('/desactivar')).every(c=>c.params.confirmar==='true'));
    assert.ok(calls.some(c=>c.method==='PUT'&&c.path==='/Categoria/3'));
  } finally {model.dispose();clearSession();server.closeAllConnections();await new Promise(r=>server.close(r));}
});
await test('Categorías descarta respuestas de otra sesión y bloquea doble envío',async()=>{
  const original=api.defaults.adapter;let finish,calls=0;login();const model=createCategoriesState();
  api.defaults.adapter=config=>{calls++;return new Promise(resolve=>{finish=()=>resolve({data:{mensaje:'Guardado'},status:201,statusText:'OK',headers:{},config});});};
  try {
    const first=model.save(null,{nombre:'Arte'});await new Promise(r=>setImmediate(r));
    assert.equal(await model.save(null,{nombre:'Arte'}),false);assert.equal(calls,1);
    clearSession();await model.reset();finish();assert.equal(await first,false);assert.equal(model.state.success,'');assert.deepEqual(model.state.items,[]);
    login(2,['Asistente']);assert.equal(await model.save(null,{nombre:'Arte'}),false);assert.equal(calls,1);
  } finally {model.dispose();clearSession();api.defaults.adapter=original;}
});
