import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createServer } from 'node:http';
const storage=()=>{const m=new Map();return{getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)};};
globalThis.sessionStorage=storage();globalThis.localStorage=storage();globalThis.window=new EventTarget();
const {default:api}=await import('../src/api/axios.js');
const {saveSession,clearSession}=await import('../src/state/session.js');
const {validateInterests,getRecommendations}=await import('../src/api/recommendations.js');
const {createRecommendationsState}=await import('../src/state/recommendations.js');
const login=id=>saveSession({idUsuario:id,correo:`persona${id}@example.test`,token:`${id}.${Buffer.from(JSON.stringify({exp:Date.now()/1000+3600})).toString('base64url')}.test`},true);
await test('Intereses: límites, duplicados e IDs inválidos',()=>{
  for(const ids of [[],[1,1],[0],[-1],['1'],[1,2,3,4,5,6],null])assert.ok(validateInterests(ids));
  assert.equal(validateInterests([1,2,3,4,5]),'');
});
await test('HTTP simulado: popular, guardado, fallo 409 y recarga fallida no inventan éxito',async()=>{
  let selected=[], rejectSave=false, failFeed=false, writes=0; const options=[{idInteres:1,nombre:'Música'},{idInteres:2,nombre:'Arte'}];
  const calls=[];
  const server=createServer(async(req,res)=>{
    calls.push([req.method,req.url,req.headers.authorization]);let raw='';for await(const c of req)raw+=c;
    const json=(status,data)=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(data));};
    if(req.url==='/Recomendacion/intereses')return json(200,options);
    if(req.url==='/Recomendacion/mis-intereses'){
      if(req.method==='PUT'){
        if(rejectSave)return json(409,{mensaje:'Actualiza e inténtalo nuevamente.'});
        const body=JSON.parse(raw);assert.deepEqual(Object.keys(body),['idIntereses']);
        selected=options.filter(i=>body.idIntereses.includes(i.idInteres));writes++;
      }
      return json(200,{datos:selected});
    }
    if(req.url==='/Recomendacion'){
      if(failFeed)return json(500,{mensaje:'Servicio no disponible.'});
      return json(200,{datos:{titulo:selected.length?'Recomendado para ti':'Populares cerca de ti',esPopular:!selected.length,tieneIntereses:!!selected.length,eventos:selected.length?[{idEvento:4,nombre:'Concierto',fechaHoraInicio:'2027-12-01T20:00:00',categoria:'Concierto',departamento:'Lima',distrito:'Barranco',precio:60,cuposDisponibles:10,motivo:'Porque te interesa Música'}]:[]}});
    }
    return json(501,{mensaje:'Ruta no simulada.'});
  });
  await new Promise(r=>server.listen(0,'127.0.0.1',r));api.defaults.baseURL=`http://127.0.0.1:${server.address().port}`;login(1);const model=createRecommendationsState();
  try{
    await model.load();assert.equal(model.state.result.esPopular,true);assert.deepEqual(model.state.result.eventos,[]);
    assert.equal(await model.save([]),false);assert.equal(writes,0);
    assert.equal(await model.save([99]),false);assert.equal(writes,0);
    assert.equal(await model.save([1]),true);assert.equal(model.state.result.esPopular,false);
    assert.equal(model.state.result.eventos[0].id,4);assert.equal(model.state.result.eventos[0].motivo,'Porque te interesa Música');
    rejectSave=true;assert.equal(await model.save([2]),false);assert.equal(writes,1);assert.deepEqual(model.state.interests.map(i=>i.idInteres),[1]);assert.equal(model.state.saved,false);assert.match(model.state.saveError,/Actualiza/);
    rejectSave=false;failFeed=true;assert.equal(await model.save([2]),true);assert.equal(model.state.saved,true);assert.equal(model.state.result,null);assert.match(model.state.error,/Servicio/);assert.equal(writes,2);
    assert.ok(calls.every(c=>c[2]?.startsWith('Bearer ')));
  }finally{model.dispose();clearSession();server.closeAllConnections();await new Promise(r=>server.close(r));}
});
await test('Una respuesta tardía no mezcla recomendaciones de otra cuenta',async()=>{
  const original=api.defaults.adapter;let finish;
  login(1);const model=createRecommendationsState();
  api.defaults.adapter=c=>{
    const response=data=>({data,status:200,statusText:'OK',headers:{},config:c});
    if(c.url==='/Recomendacion')return new Promise(r=>{finish=()=>r(response({datos:{titulo:'Anterior',esPopular:false,eventos:[{idEvento:99}]}}));});
    return Promise.resolve(response(c.url.endsWith('/intereses')?[]:{datos:[]}));
  };
  try{
    const old=model.load();await new Promise(r=>setImmediate(r));login(2);
    api.defaults.adapter=async c=>({data:c.url==='/Recomendacion'?{datos:{titulo:'Actual',esPopular:true,eventos:[]}}:c.url.endsWith('/intereses')?[]:{datos:[]},status:200,statusText:'OK',headers:{},config:c});
    await model.load();finish();await old;assert.equal(model.state.result.titulo,'Actual');assert.deepEqual(model.state.interests,[]);
    api.defaults.adapter=async c=>({data:{datos:{}},status:200,statusText:'OK',headers:{},config:c});await assert.rejects(getRecommendations(),/leer las recomendaciones/);
  }finally{model.dispose();api.defaults.adapter=original;clearSession();}
});
