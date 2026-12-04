// API en memoria + dist en el puerto 9012. Sin conexión al backend ni BD.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
const port=Number(process.env.CHECKIN_PREVIEW_PORT || 9012);
const root=resolve('dist'),used=new Set(),entries=[];
const token=`test.${Buffer.from(JSON.stringify({exp:Date.now()/1000+3600})).toString('base64url')}.test`;
const user={idUsuario:100,nombre:'Organizador',apellido:'Simulado',correo:'prueba@example.test',roles:['Organizador']};
const event={idEvento:4,nombre:'Concierto de prueba · simulación local',fechaHoraInicio:new Date(Date.now()-3600000).toISOString(),fechaHoraFin:new Date(Date.now()+3600000).toISOString(),lugar:'Auditorio de prueba, Lima'};
createServer(async(req,res)=>{
  const json=(status,data)=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(data));};
  try {
    const path=new URL(req.url,'http://localhost').pathname;
    if(path.startsWith('/api/')) {
      console.log(`${req.method} ${path}`);
      if(path==='/api/Usuario/login')return json(200,{datos:{...user,token}});
      if(!req.headers.authorization)return json(401,{mensaje:'Inicia sesión.'});
      if(path==='/api/Usuario/perfil')return json(200,{datos:user});
      if(path==='/api/Notificacion/no-leidas')return json(200,{noLeidas:0});
      if(path==='/api/CheckIn/eventos')return json(200,[event]);
      if(path==='/api/CheckIn/4/resumen')return json(200,{datos:{idEvento:4,evento:event.nombre,ingresados:entries.length,vendidas:10,ultimosIngresos:entries}});
      if(req.method==='POST'&&path==='/api/CheckIn/validar') {
        let raw='';for await(const c of req)raw+=c;const dto=JSON.parse(raw);
        if(dto.idEvento!==4)return json(403,{mensaje:'Solo puedes validar entradas de tus propios eventos.'});
        const deny=mensaje=>json(200,{datos:{permitido:false,mensaje,ingresados:entries.length,vendidas:10}});
        if(dto.codigo==='22222222-2222-2222-2222-222222222222')return deny('Entrada anulada.');
        if(dto.codigo==='33333333-3333-3333-3333-333333333333')return json(400,{datos:{permitido:false,mensaje:'El check-in de este evento no está habilitado en este momento.'}});
        if(!['11111111-1111-1111-1111-111111111111','44444444-4444-4444-4444-444444444444'].includes(dto.codigo))return deny('Código no válido.');
        if(used.has(dto.codigo))return deny('Entrada ya utilizada.');
        used.add(dto.codigo);const row={asistente:'Asistente de prueba',numeroEntrada:1,fechaHora:new Date().toISOString()};entries.unshift(row);
        // Error tras registrar: evita reintentos transparentes del transporte del navegador.
        if(dto.codigo.startsWith('4444'))return json(503,{mensaje:'Respuesta de ingreso no disponible.'});
        return json(200,{datos:{permitido:true,mensaje:'Acceso permitido',asistente:row.asistente,numeroEntrada:1,totalEntradas:1,fechaUso:row.fechaHora,ingresados:entries.length,vendidas:10}});
      }
      return json(501,{mensaje:'Ruta fuera del escenario simulado.'});
    }
    const file=resolve(root,'.'+decodeURIComponent(path==='/'?'/index.html':path));
    if(!file.startsWith(root+sep))return json(403,{mensaje:'Ruta no permitida.'});
    const bytes=await readFile(file);res.writeHead(200,{'Content-Type':({'.html':'text/html','.js':'text/javascript','.css':'text/css','.woff2':'font/woff2','.woff':'font/woff','.svg':'image/svg+xml'}[extname(file)]||'application/octet-stream')});res.end(bytes);
  } catch { json(500,{mensaje:'Error del simulador.'}); }
}).listen(port,'127.0.0.1',()=>console.log('Simulación check-in sin BD: http://127.0.0.1:' + port + '/#/check-in'));
