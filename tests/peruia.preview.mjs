// Simulación visual: nunca contacta API, BD ni proveedor de IA reales.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
const root = resolve('dist'), port = Number(process.env.PERUIA_PREVIEW_PORT || 9022);
const event = { idEvento: 4, nombre: 'Concierto de prueba · simulación', categoria: 'Música', descripcion: 'Evento del simulador local, sin conexión a BD.', fechaHoraInicio: '2026-12-12T18:00:00', fechaHoraFin: '2026-12-12T22:00:00', lugar: 'Lima', direccion: 'Auditorio de prueba', distrito: 'Miraflores', departamento: 'Lima', precio: 45, precioTexto: 'S/ 45', cuposDisponibles: 10, estado: 'Publicado', motivo: 'Coincide con tu consulta de música.', organizador: 'Organizador simulado', resenas: [] };
createServer(async(req,res) => {
  const json = (status,data) => { res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(data)); };
  try {
    const url = new URL(req.url,'http://localhost');
    if(url.pathname.startsWith('/api/')) {
      console.log(`${req.method} ${url.pathname}`);
      if(req.method==='POST' && url.pathname==='/api/PeruIA/chat') {
        let raw='';for await(const chunk of req)raw+=chunk;const {mensaje}=JSON.parse(raw);
        if(mensaje.toLowerCase().includes('error'))return json(503,{mensaje:'PeruIA no está disponible en este momento.',datos:{disponible:false,enlaceBuscador:'/eventos'}});
        const answer=()=>json(200,{datos:{disponible:true,respuesta:'Te recomiendo este evento de música.\nRespuesta simulada, sin consultar IA.',eventos:[event]}});
        if(mensaje.toLowerCase().includes('lenta'))return setTimeout(answer,4000);
        return answer();
      }
      if(url.pathname==='/api/Categoria')return json(200,[{idCategoria:1,nombre:'Música'}]);
      if(url.pathname==='/api/Evento')return json(200,{datos:{items:[event],total:1,totalPaginas:1,pagina:1,tamanoPagina:12}});
      if(url.pathname==='/api/Evento/4')return json(200,{datos:event});
      if(url.pathname==='/api/Evento/4/disponibilidad')return json(200,{datos:{cuposDisponibles:10,entradasVendidas:0,aforoMaximo:10}});
      return json(501,{mensaje:'Ruta fuera del escenario simulado.'});
    }
    const file=resolve(root,'.'+decodeURIComponent(url.pathname==='/'?'/index.html':url.pathname));
    if(!file.startsWith(root+sep))return json(403,{});
    const bytes=await readFile(file);
    res.writeHead(200,{'Content-Type':({'.html':'text/html','.js':'text/javascript','.css':'text/css','.woff2':'font/woff2','.woff':'font/woff','.ttf':'font/ttf','.svg':'image/svg+xml','.jpg':'image/jpeg'}[extname(file)]||'application/octet-stream')});res.end(bytes);
  } catch { json(500,{mensaje:'Error del simulador.'}); }
}).listen(port,'127.0.0.1',()=>console.log(`Simulación PeruIA sin BD: http://127.0.0.1:${port}/#/inicio`));
