// Contrato tomado de CompraController/CompraDTO/CompraService. Sin llamadas a la BD.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createServer } from 'node:http';
const storage = () => { const m = new Map(); return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)}; };
globalThis.sessionStorage=storage();globalThis.localStorage=storage();globalThis.window=new EventTarget();
const {default:api}=await import('../src/api/axios.js');
const {saveSession,clearSession}=await import('../src/state/session.js');
const {buyTickets,getMyTickets,getPurchase,getTicketPdf}=await import('../src/api/purchases.js');
const {rememberAttempt,readAttempt,forgetAttempt,paymentError,purchasePayload,ticketStatus}=await import('../src/utils/checkout.js');
const form={titularTarjeta:' PRUEBA ',numeroTarjeta:'4111111111111111',vencimiento:'12/39',cvv:'123'};
await test('Operación persiste sin tarjeta, aislada por usuario/evento y gratuita omite pago',()=>{
  const a=rememberAttempt(1,4,2,50);
  assert.equal(rememberAttempt(1,4,7,999).codigoOperacion,a.codigoOperacion);
  assert.equal(readAttempt(1,4).cantidad,2);assert.equal(readAttempt(2,4),null);
  assert.equal(readAttempt(1,5),null);assert.deepEqual(Object.keys(a).sort(),['cantidad','codigoOperacion','idEvento','precio']);
  assert.deepEqual(purchasePayload({...a,precio:0},form),{codigoOperacion:a.codigoOperacion,idEvento:4,cantidad:2});
  forgetAttempt(1,4);assert.notEqual(rememberAttempt(1,4,2,50).codigoOperacion,a.codigoOperacion);forgetAttempt(1,4);
});
await test('Pago validado por formato y fin de mes; entradas anuladas no habilitan QR',()=>{
  assert.equal(paymentError(form,50,new Date(2026,10,26)),'');assert.equal(paymentError({},0),'');
  assert.match(paymentError({...form,vencimiento:'00/30'},1),/MM\/AA/);
  assert.match(paymentError({...form,vencimiento:'10/26'},1,new Date(2026,10,1)),/vencida/);
  assert.equal(paymentError({...form,vencimiento:'11/26'},1,new Date(2026,10,30)),'');
  assert.match(paymentError({...form,cvv:'12'},1),/CVV/);
  assert.equal(ticketStatus({estado:'Valida',eventoCancelado:true}).qr,false);
  assert.equal(ticketStatus({estado:'Utilizada'}).qr,false);assert.equal(ticketStatus({estado:'Valida'}).qr,true);
});
await test('HTTP real contra simulador: timeout tras guardar, reintento único, errores y PDF',async()=>{
  let writes=0, drop=true, mode='', auth=[]; const orders=new Map();
  const server=createServer(async(req,res)=>{
    auth.push(req.headers.authorization);let body='';for await(const chunk of req)body+=chunk;
    const json=(status,data)=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(data));};
    if(req.method==='POST' && req.url==='/Compra'){
      if(mode==='reject')return json(402,{mensaje:'Pago rechazado.'});
      if(mode==='soldout')return json(409,{mensaje:'No quedan entradas suficientes.'});
      const dto=JSON.parse(body);assert.ok(dto.codigoOperacion);assert.equal(dto.cantidad,2);
      if(!orders.has(dto.codigoOperacion)){writes++;orders.set(dto.codigoOperacion,{idCompra:42,estado:'Pagada',entradas:[{idEntrada:8}],cantidad:2});}
      if(drop){drop=false;return;} // Escritura aceptada, respuesta perdida.
      return json(200,{datos:orders.get(dto.codigoOperacion)});
    }
    if(req.url==='/Compra/mis-entradas')return json(200,[{idEntrada:8}]);
    if(req.url==='/Compra/42')return json(200,{datos:{idCompra:42}});
    if(req.url==='/Compra/entradas/8/pdf'){res.writeHead(200,{'Content-Type':'application/pdf'});return res.end('%PDF-1.4\nmock');}
    if(req.url.endsWith('/pdf'))return json(404,{mensaje:'Entrada no encontrada.'});
    return json(501,{mensaje:'Ruta no simulada.'});
  });
  await new Promise(r=>server.listen(0,'127.0.0.1',r));api.defaults.baseURL=`http://127.0.0.1:${server.address().port}`;
  saveSession({correo:'local@example.test',idUsuario:1,token:`x.${Buffer.from(JSON.stringify({exp:Date.now()/1000+3600})).toString('base64url')}.x`},true);
  const oldTimeout=api.defaults.timeout;api.defaults.timeout=100;
  try{
    const attempt=rememberAttempt(1,4,2,50);
    await assert.rejects(buyTickets(purchasePayload(attempt,form)),e=>e.code==='ECONNABORTED');
    assert.equal(writes,1);api.defaults.timeout=2000;
    const result=await buyTickets(purchasePayload(readAttempt(1,4),form));assert.equal(result.idCompra,42);assert.equal(writes,1);
    mode='reject';await assert.rejects(buyTickets(purchasePayload(attempt,form)),e=>e.response.status===402);
    mode='soldout';await assert.rejects(buyTickets(purchasePayload(attempt,form)),e=>e.response.status===409);
    assert.equal((await getMyTickets()).length,1);assert.equal((await getPurchase(42)).idCompra,42);
    assert.ok((await (await getTicketPdf(8)).text()).startsWith('%PDF-'));
    await assert.rejects(getTicketPdf(999),/Entrada no encontrada/);
    assert.ok(auth.every(h=>h?.startsWith('Bearer ')));
  }finally{api.defaults.timeout=oldTimeout;clearSession();server.closeAllConnections();await new Promise(r=>server.close(r));}
});
