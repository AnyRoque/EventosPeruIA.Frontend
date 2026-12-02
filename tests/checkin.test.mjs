import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createServer } from 'node:http';
const storage=()=>{const m=new Map();return{getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)};};
globalThis.sessionStorage=storage();globalThis.localStorage=storage();globalThis.window=new EventTarget();
const {default:api}=await import('../src/api/axios.js');
const {saveSession,clearSession}=await import('../src/state/session.js');
const {checkInCodeError}=await import('../src/api/checkin.js');
const {createCheckInState}=await import('../src/state/checkin.js');
const login=(id=1,roles=['Organizador'])=>saveSession({idUsuario:id,correo:'organizador@example.test',roles,token:`${id}.${Buffer.from(JSON.stringify({exp:Date.now()/1000+3600})).toString('base64url')}.test`},true);
const code='11111111-1111-1111-1111-111111111111';
await test('Código completo; vacío/URL inválidos sin consumo de entrada',()=>{
  assert.equal(checkInCodeError(` ${code} `),'');assert.ok(checkInCodeError(''));assert.ok(checkInCodeError('https://example.test'));assert.ok(checkInCodeError('123'));
});
await test('HTTP: permitido, usado, anulado, fuera de horario y respuesta perdida sin reintentos',async()=>{
  let mode='allow',used=false,ingresados=0,posts=0,failSummary=false;const calls=[];
  const server=createServer(async(req,res)=>{
    const path=new URL(req.url,'http://localhost').pathname;calls.push({path,method:req.method,auth:req.headers.authorization});
    const json=(status,data)=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(data));};
    if(path==='/CheckIn/eventos')return json(200,[{idEvento:4,nombre:'Evento simulado'}]);
    if(path==='/CheckIn/4/resumen')return failSummary?json(503,{mensaje:'Resumen no disponible.'}):json(200,{datos:{idEvento:4,ingresados,vendidas:5,ultimosIngresos:[]}});
    if(req.method==='POST'&&path==='/CheckIn/validar'){
      posts++;let raw='';for await(const c of req)raw+=c;assert.deepEqual(JSON.parse(raw),{idEvento:4,codigo:code});
      if(mode==='time')return json(400,{datos:{permitido:false,mensaje:'El check-in no está habilitado.'}});
      if(mode==='cancel')return json(200,{datos:{permitido:false,mensaje:'Entrada anulada.'}});
      if(mode==='other')return json(200,{datos:{permitido:false,mensaje:'Esta entrada no corresponde a este evento.'}});
      if(mode==='lost'){ingresados++;return req.socket.destroy();}
      if(mode==='malformed')return json(200,{datos:{mensaje:'Sin confirmación'}});
      if(used)return json(200,{datos:{permitido:false,mensaje:'Entrada ya utilizada.'}});
      used=true;ingresados++;return json(200,{datos:{permitido:true,mensaje:'Acceso permitido',asistente:'Persona de prueba',numeroEntrada:1,totalEntradas:1,fechaUso:'2026-12-01T18:00:00'}});
    }
    json(501,{mensaje:'Ruta fuera del contrato.'});
  });
  await new Promise(r=>server.listen(0,'127.0.0.1',r));api.defaults.baseURL=`http://127.0.0.1:${server.address().port}`;login();const model=createCheckInState();
  try {
    await model.loadEvents();assert.equal(model.state.eventId,4);assert.equal(model.state.summary.ingresados,0);
    assert.equal(await model.validate('corto'),false);assert.equal(posts,0);
    assert.equal(await model.validate(` ${code} `),true);assert.equal(model.state.result.status,'allowed');assert.equal(model.state.summary.ingresados,1);
    assert.equal(await model.validate(code),false);assert.equal(posts,1);
    model.next();assert.equal(await model.validate(code),false);assert.equal(model.state.result.status,'rejected');assert.match(model.state.result.mensaje,/utilizada/);
    for(const nextMode of ['cancel','time','other']){model.next();mode=nextMode;await model.validate(code);assert.equal(model.state.result.status,'rejected');}
    model.next();mode='lost';await model.validate(code);assert.equal(model.state.result.status,'uncertain');assert.equal(model.state.summary.ingresados,2);assert.equal(posts,6);
    model.next();mode='malformed';await model.validate(code);assert.equal(model.state.result.status,'uncertain');
    model.next();mode='allow';used=false;failSummary=true;await model.validate(code);assert.equal(model.state.result.status,'allowed');assert.match(model.state.summaryError,/Resumen no disponible/);assert.equal(model.state.summary,null);
    failSummary=false;await model.loadSummary();assert.equal(model.state.summary.ingresados,3);
    await model.selectEvent(null);assert.equal(model.state.result,null);assert.equal(model.state.summary,null);
    assert.equal(await model.validate(code),false);assert.equal(posts,8);
    assert.ok(calls.every(c=>c.auth.startsWith('Bearer ')));
  } finally {model.dispose();clearSession();server.closeAllConnections();await new Promise(r=>server.close(r));}
});
await test('Doble envío bloqueado, cambio de evento y de sesión descarta respuesta antigua',async()=>{
  login();const original=api.defaults.adapter;let finish,writes=0;
  const model=createCheckInState();model.state.events=[{idEvento:4},{idEvento:5}];model.state.eventId=4;
  api.defaults.adapter=config=>{writes++;return new Promise(resolve=>{finish=()=>resolve({data:{datos:{permitido:true,mensaje:'Acceso permitido'}},status:200,statusText:'OK',headers:{},config});});};
  try {
    const pending=model.validate(code);await new Promise(r=>setImmediate(r));assert.equal(await model.validate(code),false);await model.selectEvent(5);assert.equal(model.state.eventId,4);assert.equal(writes,1);
    clearSession();await model.reset();finish();await pending;assert.equal(model.state.result,null);assert.equal(model.state.summary,null);assert.equal(model.state.busy,false);
    login(2,['Asistente']);assert.equal(await model.validate(code),false);assert.equal(writes,1);
  } finally {model.dispose();clearSession();api.defaults.adapter=original;}
});
await test('Resumen tardío de otro evento y lista vacía',async()=>{
  login();const original=api.defaults.adapter;let finish;
  const model=createCheckInState();model.state.events=[{idEvento:4},{idEvento:5}];
  api.defaults.adapter=config=>config.url==='/CheckIn/4/resumen'?new Promise(resolve=>{finish=()=>resolve({data:{datos:{ingresados:99,vendidas:99,ultimosIngresos:[]}},status:200,statusText:'OK',headers:{},config});}):Promise.resolve({data:config.url==='/CheckIn/eventos'?[]:{datos:{ingresados:2,vendidas:4,ultimosIngresos:[]}},status:200,statusText:'OK',headers:{},config});
  try {
    const old=model.selectEvent(4);await new Promise(r=>setImmediate(r));await model.selectEvent(5);finish();await old;assert.equal(model.state.eventId,5);assert.equal(model.state.summary.ingresados,2);
    await model.loadEvents();assert.deepEqual(model.state.events,[]);assert.equal(model.state.eventId,null);assert.equal(model.state.summary,null);
  } finally {model.dispose();clearSession();api.defaults.adapter=original;}
});
