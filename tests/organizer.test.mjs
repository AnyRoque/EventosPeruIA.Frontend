import assert from 'node:assert/strict';
import { test } from 'node:test';
globalThis.sessionStorage={getItem:()=>null,removeItem:()=>{}};
globalThis.window=new EventTarget();
const {default:api}=await import('../src/api/axios.js');
const {saveEvent,publishEvent,cancelEvent,uploadEventImage,removeEventImage}=await import('../src/api/organizer.js');
const {eventPayload,capacityRule,priceRule,endRule,imageRule}=await import('../src/utils/organizer.js');
const form={nombre:' Evento real ',descripcion:' Descripción del evento de prueba ',idCategoria:4,fechaHoraInicio:'2027-01-20T18:30:00',fechaHoraFin:'2027-01-20T20:30:00',departamento:'Lima',distrito:' Surco ',direccion:' Avenida de prueba 123 ',aforoMaximo:'100',precio:'25.50',publicar:false};
test('Payload conserva hora local, normaliza texto y no publica borrador al editar',()=>{
  const dto=eventPayload(form);
  assert.equal(dto.nombre,'Evento real'); assert.equal(dto.fechaHoraInicio,form.fechaHoraInicio);
  assert.equal(dto.precio,25.5);assert.equal(dto.aforoMaximo,100);assert.equal(dto.publicar,false);assert.equal(dto.confirmarCambios,false);
});
test('Validaciones: aforo vendido, enteros, precio y orden de fechas',()=>{
  assert.notEqual(capacityRule(4,5),true);assert.equal(capacityRule(5,5),true);assert.notEqual(capacityRule(1.5),true);
  assert.notEqual(priceRule('1.001'),true);assert.notEqual(priceRule(''),true);assert.equal(priceRule(0),true);
  assert.notEqual(endRule(form.fechaHoraInicio,form.fechaHoraFin),true);assert.equal(endRule(form.fechaHoraFin,form.fechaHoraInicio),true);
});
test('Portada: extensión y tamaño antes de enviar',()=>{
  assert.equal(imageRule({name:'foto.jpg',size:2048}),true);assert.notEqual(imageRule({name:'foto.svg',size:20}),true);
  assert.notEqual(imageRule({name:'foto.png',size:3*1024*1024}),true);assert.notEqual(imageRule(null),true);
});
test('Escrituras: métodos y payloads correctos, con transporte simulado sin BD',async()=>{
  const calls=[]; const original=api.defaults.adapter;
  api.defaults.adapter=async config=>{calls.push(config);return {data:{mensaje:'OK',datos:{idEvento:7}},status:200,statusText:'OK',headers:{},config};};
  try {
    await saveEvent(null,eventPayload(form));await saveEvent(7,eventPayload(form,true));await publishEvent(7);await cancelEvent(7,'Motivo suficientemente detallado.');
    await uploadEventImage(7,new File(['test'],'foto.png',{type:'image/png'}));await removeEventImage(7);
    assert.deepEqual(calls.map(c=>[c.method,c.url]),[['post','/Evento'],['put','/Evento/7'],['patch','/Evento/7/publicar'],['post','/Evento/7/cancelar'],['post','/Evento/7/imagen'],['delete','/Evento/7/imagen']]);
    assert.equal(JSON.parse(calls[1].data).confirmarCambios,true);
    assert.equal(JSON.parse(calls[3].data).motivo,'Motivo suficientemente detallado.');
    assert.equal(calls[4].data.get('imagen').name,'foto.png');
  } finally {api.defaults.adapter=original;}
});
test('Conflicto 409: no se reintenta ni confirma automáticamente',async()=>{
  const original=api.defaults.adapter;let calls=0;
  api.defaults.adapter=async()=>{calls++;throw {response:{status:409,data:{mensaje:'Se requiere confirmarCambios=true'}}};};
  try{await assert.rejects(saveEvent(7,eventPayload(form)),e=>e.response.status===409);assert.equal(calls,1);}
  finally{api.defaults.adapter=original;}
});
