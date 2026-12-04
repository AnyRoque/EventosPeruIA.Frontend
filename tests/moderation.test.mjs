import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createServer } from 'node:http';
const storage=()=>{const m=new Map();return{getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)};};
globalThis.sessionStorage=storage();globalThis.localStorage=storage();globalThis.window=new EventTarget();
const {default:api}=await import('../src/api/axios.js');
const {saveSession,clearSession,canAdminister}=await import('../src/state/session.js');
const {reasonError,allowedActions,moderate,historyFilterError,historyActionLabel,getModeration}=await import('../src/api/moderation.js');
const {createModerationState}=await import('../src/state/moderation.js');
const login=(id=1,roles=['Administrador'],verified=true)=>saveSession({idUsuario:id,correo:`persona${id}@example.test`,roles,token:`${id}.${Buffer.from(JSON.stringify({exp:Date.now()/1000+3600})).toString('base64url')}.test`},verified);
await test('Historial valida calendario, rango y contrato de solo lectura',async()=>{
  assert.equal(historyFilterError({desde:'2024-02-29',hasta:'2024-02-29'}),'');
  assert.equal(historyFilterError({hasta:'2026-11-30'}),'');
  for(const desde of ['2026-02-29','2026-02-30','2026-13-01','30/11/2026','0000-01-01','9999-12-31'])assert.ok(historyFilterError({desde}));
  assert.ok(historyFilterError({desde:'2026-11-30',hasta:'2026-11-29'}));
  assert.ok(historyFilterError({accion:'BorrarHistorial'}));
  assert.equal(historyActionLabel('OcultarResena'),'Ocultamiento de reseña');
  assert.equal(historyActionLabel('AccionNueva'),'AccionNueva');
  assert.deepEqual(allowedActions('historial',{}),{});
  await assert.rejects(moderate('historial',1,'suspender','Motivo de prueba'),/solo lectura/);
});
await test('Historial: GET conserva filtros al paginar, error, reintento y limpiar',async()=>{
  const calls=[];let fail=false;
  const server=createServer((req,res)=>{
    const url=new URL(req.url,'http://localhost');calls.push({method:req.method,path:url.pathname,params:Object.fromEntries(url.searchParams),auth:req.headers.authorization});
    res.writeHead(fail?503:200,{'Content-Type':'application/json'});
    const page=Number(url.searchParams.get('pagina'));
    res.end(JSON.stringify(fail?{mensaje:'Servicio temporalmente no disponible.'}:{datos:{items:page===2?[{idModeracion:21,accion:'OcultarResena'}]:[],total:21,totalPaginas:2,pagina:page,tamanoPagina:20}}));
  });
  await new Promise(r=>server.listen(0,'127.0.0.1',r));api.defaults.baseURL=`http://127.0.0.1:${server.address().port}`;login();const model=createModerationState();
  try {
    Object.assign(model.state,{kind:'historial',accion:'OcultarResena',desde:'2026-10-01',hasta:'2026-11-30',page:4,buscar:'ignorar',estado:'Visible'});
    await model.load();assert.equal(model.state.page,2);assert.equal(model.state.items[0].idModeracion,21);
    assert.deepEqual(calls.map(c=>c.params),[4,2].map(pagina=>({pagina:String(pagina),accion:'OcultarResena',desde:'2026-10-01',hasta:'2026-11-30'})));
    assert.equal(await model.apply(model.state.items[0],'ocultar','Motivo de prueba'),false);
    fail=true;await model.load();assert.match(model.state.error,/Servicio temporalmente/);assert.deepEqual(model.state.items,[]);assert.equal(model.state.loading,false);
    fail=false;await model.load();assert.equal(model.state.error,'');assert.equal(model.state.items.length,1);
    await model.reset();assert.deepEqual(calls.at(-1).params,{pagina:'1'});assert.equal(model.state.accion,'');assert.equal(model.state.desde,'');assert.equal(model.state.hasta,'');
    const count=calls.length;await assert.rejects(getModeration('historial',{desde:'2026-02-30'}));assert.equal(calls.length,count);
    assert.ok(calls.every(c=>c.method==='GET'&&c.path==='/Moderacion/historial'&&c.auth.startsWith('Bearer ')));
  } finally { model.dispose();clearSession();server.closeAllConnections();await new Promise(r=>server.close(r)); }
});
await test('Rol verificado, motivo recortado y prohibición de suspenderse',()=>{
  login(1,['Administrador'],false);assert.equal(canAdminister.value,false);login();assert.equal(canAdminister.value,true);
  login(2,['Asistente']);assert.equal(canAdminister.value,false);clearSession();
  assert.ok(reasonError('suspender','          '));assert.ok(reasonError('suspender','corto'));
  assert.equal(reasonError('suspender','Motivo de prueba'),'');assert.equal(reasonError('reactivar',''),'');
  assert.ok(reasonError('reactivar','a'.repeat(501)));
  assert.equal(allowedActions('usuarios',{idUsuario:1,estado:'Activo'},1).suspend,false);
  assert.equal(allowedActions('eventos',{estado:'Suspendido',puedeReactivar:false},1).reactivate,false);
});
await test('HTTP simulado: PATCH confirmado, error tras guardar, filtros y última página',async()=>{
  let status='Publicado', fail=false, writes=0;const calls=[];
  const row=()=>({idEvento:4,nombre:'Evento simulado',estado:status,puedeSuspender:status==='Publicado',puedeReactivar:status==='Suspendido'});
  const server=createServer(async(req,res)=>{
    const url=new URL(req.url,'http://localhost');calls.push({method:req.method,path:url.pathname,params:url.searchParams,auth:req.headers.authorization});
    const json=(code,data)=>{res.writeHead(code,{'Content-Type':'application/json'});res.end(JSON.stringify(data));};
    if(req.method==='PATCH'){
      let raw='';for await(const c of req)raw+=c;assert.deepEqual(JSON.parse(raw),{motivo:'Motivo de prueba'});writes++;
      status=url.pathname.endsWith('suspender')?'Suspendido':'Publicado';
      return fail?json(500,{mensaje:'Falló la notificación.'}):json(200,{mensaje:'Estado guardado.',datos:null});
    }
    const page=Number(url.searchParams.get('pagina'));
    return json(200,{datos:{items:page===1?[row()]:[],total:1,totalPaginas:1,pagina:page,tamanoPagina:20}});
  });
  await new Promise(r=>server.listen(0,'127.0.0.1',r));api.defaults.baseURL=`http://127.0.0.1:${server.address().port}`;login();const model=createModerationState();
  try {
    model.state.page=2;model.state.buscar=' evento ';model.state.estado='Publicado';await model.load();assert.equal(model.state.page,1);assert.equal(model.state.items.length,1);
    assert.equal(calls[0].params.get('buscar'),'evento');assert.equal(calls[0].params.get('estado'),'Publicado');
    assert.equal(await model.apply(model.state.items[0],'suspender','corto'),false);assert.equal(writes,0);
    assert.equal(await model.apply(model.state.items[0],'suspender',' Motivo de prueba '),true);assert.equal(model.state.items[0].estado,'Suspendido');
    fail=true;assert.equal(await model.apply(model.state.items[0],'reactivar','Motivo de prueba'),false);
    assert.equal(model.state.items[0].estado,'Publicado');assert.match(model.state.actionError,/Revisa el estado actualizado/);assert.equal(model.state.success,'');assert.equal(writes,2);
    assert.deepEqual(calls.filter(c=>c.method==='PATCH').map(c=>c.path),['/Moderacion/eventos/4/suspender','/Moderacion/eventos/4/reactivar']);
    assert.ok(calls.every(c=>c.auth?.startsWith('Bearer ')));
  }finally{model.dispose();clearSession();server.closeAllConnections();await new Promise(r=>server.close(r));}
});
await test('Cambiar de sesión descarta una lista tardía',async()=>{
  const adapter=api.defaults.adapter;let finish;login();const model=createModerationState();
  api.defaults.adapter=c=>new Promise(resolve=>{finish=()=>resolve({data:{datos:{items:[{idUsuario:99}],total:1,totalPaginas:1}},status:200,statusText:'OK',headers:{},config:c});});
  try{
    const old=model.load();await new Promise(r=>setImmediate(r));clearSession();await model.reset();finish();await old;
    assert.deepEqual(model.state.items,[]);assert.equal(model.state.loading,false);assert.equal(await model.apply({idUsuario:1,estado:'Activo'},'suspender','Motivo de prueba'),false);
  }finally{model.dispose();api.defaults.adapter=adapter;clearSession();}
});

await test('Reseñas: ocultamiento, acciones incompatibles y fallo posterior a guardar por HTTP',async()=>{
  const rows=[1,2,3].map(idResena=>({idResena,evento:'Evento simulado',usuario:'Autor',calificacion:4,comentario:'Comentario de prueba',estado:'Visible',fechaPublicacion:'2026-11-20T12:00:00'}));
  const calls=[];let failAfterSave=false;
  const server=createServer(async(req,res)=>{
    const url=new URL(req.url,'http://localhost');
    const json=(code,data)=>{res.writeHead(code,{'Content-Type':'application/json'});res.end(JSON.stringify(data));};
    let raw='';for await(const c of req)raw+=c;
    calls.push({method:req.method,path:url.pathname,query:url.searchParams,body:raw&&JSON.parse(raw),auth:req.headers.authorization});
    if(req.method==='GET'&&url.pathname==='/Moderacion/resenas') {
      const items=rows.filter(row=>!url.searchParams.get('estado')||row.estado===url.searchParams.get('estado'));
      return json(200,{datos:{items,total:items.length,totalPaginas:items.length?1:0,pagina:1,tamanoPagina:20}});
    }
    if(req.method==='PATCH'&&/^\/Moderacion\/resenas\/\d+\/ocultar$/.test(url.pathname)) {
      const row=rows.find(row=>row.idResena===Number(url.pathname.split('/')[3]));
      if(row.estado==='Oculta')return json(400,{mensaje:'La reseña ya está oculta.'});
      row.estado='Oculta';
      return failAfterSave?json(500,{mensaje:'Falló la notificación.'}):json(200,{mensaje:'Reseña ocultada. Ya no se muestra en la página del evento.'});
    }
    json(501,{mensaje:'Fuera del contrato simulado.'});
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  api.defaults.baseURL=`http://127.0.0.1:${server.address().port}`;login();const model=createModerationState();model.state.kind='resenas';
  try {
    model.state.estado='Visible';model.state.buscar=' Evento ';await model.load();
    assert.equal(calls[0].query.get('buscar'),'Evento');assert.equal(calls[0].query.get('estado'),'Visible');
    for(const reason of ['', '         ', 'corto', 'a'.repeat(501)])assert.equal(await model.apply(model.state.items[0],'ocultar',reason),false);
    assert.equal(await model.apply(model.state.items[0],'reactivar','Motivo de prueba'),false);
    await assert.rejects(moderate('usuarios',1,'ocultar','Motivo de prueba'),/Acción inválida/);
    await assert.rejects(moderate('resenas',1,'suspender','Motivo de prueba'),/Acción inválida/);
    assert.equal(calls.filter(c=>c.method==='PATCH').length,0);
    assert.equal(await model.apply(model.state.items[0],'ocultar',' Motivo de prueba '),true);
    assert.equal(model.state.total,2);assert.match(model.state.success,/Reseña ocultada/);
    failAfterSave=true;
    assert.equal(await model.apply(model.state.items[0],'ocultar','Motivo de prueba'),false);
    assert.equal(model.state.total,1);assert.equal(model.state.success,'');assert.match(model.state.actionError,/Revisa el estado actualizado/);
    failAfterSave=false;assert.equal(await model.apply(model.state.items[0],'ocultar','Motivo de prueba'),true);
    assert.deepEqual(model.state.items,[]);assert.equal(model.state.pages,0);assert.equal(model.state.page,1);
    model.state.estado='Oculta';await model.load();assert.equal(model.state.total,3);
    assert.equal(await model.apply(model.state.items[0],'ocultar','Motivo de prueba'),false);
    assert.equal(allowedActions('resenas',model.state.items[0]).hide,false);
    const writes=calls.filter(c=>c.method==='PATCH');assert.equal(writes.length,3);
    assert.deepEqual(writes.map(c=>c.path),[1,2,3].map(id=>`/Moderacion/resenas/${id}/ocultar`));
    assert.ok(writes.every(c=>c.body.motivo==='Motivo de prueba'&&c.auth.startsWith('Bearer ')));
  } finally { model.dispose();clearSession();server.closeAllConnections();await new Promise(resolve=>server.close(resolve)); }
});
