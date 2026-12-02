// Vista de pruebas aislada: sirve dist y una API en memoria. No conecta al backend.
// npm.cmd run build; node tests/checkout.preview.mjs -> http://127.0.0.1:9011/#/compra/4
// Contrato: CompraController.cs, CompraDTO.cs, CompraService.cs. No prueba el servidor real.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { randomUUID } from 'node:crypto';
const root=resolve('dist'), orders=new Map();let writes=0;
const token=`test.${Buffer.from(JSON.stringify({exp:Math.floor(Date.now()/1000)+3600})).toString('base64url')}.test`;
const user={idUsuario:100,nombre:'Usuario',apellido:'Simulado',correo:'prueba@example.test',roles:['Asistente']};
const event={idEvento:4,nombre:'Concierto de prueba local',categoria:'Concierto',fechaHoraInicio:'2027-12-28T20:00:00',fechaHoraFin:'2027-12-28T23:00:00',departamento:'Lima',distrito:'Barranco',direccion:'Auditorio de prueba',precio:60,cuposDisponibles:20,estado:'Publicado',estadoCompra:'Disponible',puedeComprar:true};
createServer(async(req,res)=>{
 try {
  const path=new URL(req.url,'http://localhost').pathname;
  const json=(status,data)=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(data));};
  if(path.startsWith('/api/')){
   console.log(`${req.method} ${path}`); // Sin token ni datos de tarjeta.
   if(path==='/api/Usuario/login')return json(200,{datos:{...user,token}});
   if(!req.headers.authorization)return json(401,{mensaje:'Inicia sesión.'});
   if(path==='/api/Usuario/perfil')return json(200,{datos:user});
   if(path==='/api/Notificacion/no-leidas')return json(200,{noLeidas:0});
   if(path==='/api/Evento/4')return json(200,{datos:event});
   if(path==='/api/Compra/mis-entradas')return json(200,[...orders.values()].flatMap(o=>o.entradas));
   if(req.method==='GET' && /^\/api\/Compra\/\d+$/.test(path))return json(200,{datos:[...orders.values()].find(o=>o.idCompra===Number(path.split('/').pop()))});
   if(req.method==='POST' && path==='/api/Compra'){
    let raw='';for await(const chunk of req)raw+=chunk;const dto=JSON.parse(raw);
    if(orders.has(dto.codigoOperacion))return json(200,{datos:orders.get(dto.codigoOperacion)});
    if(dto.cantidad===10)return json(409,{mensaje:'Ya no quedan entradas suficientes. Disponibles: 2'});
    if(dto.numeroTarjeta.endsWith('0000'))return json(402,{mensaje:'El pago fue rechazado.'});
    writes++;
    const order={idCompra:writes,numeroCompra:`EP-${String(writes).padStart(6,'0')}`,estado:'Pagada',evento:event.nombre,cantidad:dto.cantidad,precioUnitario:60,montoTotal:60*dto.cantidad,fechaCompra:new Date().toISOString(),entradas:[]};
    order.entradas=Array.from({length:dto.cantidad},(_,i)=>({idEntrada:writes*100+i,codigoEntrada:randomUUID(),numeroEntrada:i+1,totalEntradas:dto.cantidad,estado:'Valida',idEvento:4,evento:event.nombre,fechaHoraInicio:event.fechaHoraInicio,lugar:event.direccion,asistente:'Usuario Simulado',numeroCompra:order.numeroCompra,precioPagado:60,eventoCancelado:false,montoDevuelto:null}));
    orders.set(dto.codigoOperacion,order);console.log(`Compras en memoria: ${writes}`);
    if(dto.numeroTarjeta.endsWith('2222'))return req.socket.destroy();
    return json(201,{datos:order});
   }
   return json(501,{mensaje:'Ruta fuera del escenario simulado.'});
  }
  const file=resolve(root,'.'+decodeURIComponent(path==='/'?'/index.html':path));
  if(!file.startsWith(root+sep))return json(403,{mensaje:'Ruta no permitida.'});
  const bytes=await readFile(file);res.writeHead(200,{'Content-Type':({'.html':'text/html','.js':'text/javascript','.css':'text/css','.woff2':'font/woff2','.woff':'font/woff','.svg':'image/svg+xml'}[extname(file)]||'application/octet-stream')});res.end(bytes);
 }catch{res.writeHead(500);res.end('Error del simulador');}
}).listen(9011,'127.0.0.1',()=>console.log('Simulación local: http://127.0.0.1:9011/#/compra/4 (sin BD)'));
