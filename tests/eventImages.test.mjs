import { test } from 'node:test';
import assert from 'node:assert/strict';
import { eventImageUrl } from '../src/utils/eventImages.js';
test('Portadas locales: conservan ruta para el proxy', () => {
  assert.equal(eventImageUrl('/imagenes/eventos/portada.jpg'), '/imagenes/eventos/portada.jpg');
});
test('Portadas de API externa: utilizan host y puerto del backend', () => {
  assert.equal(eventImageUrl('/imagenes/eventos/portada.jpg', 'https://api.example.test:5166/api'), 'https://api.example.test:5166/imagenes/eventos/portada.jpg');
});
test('URL absoluta y portada ausente', () => {
  assert.equal(eventImageUrl('https://cdn.example.test/p.jpg'), 'https://cdn.example.test/p.jpg');
  assert.equal(eventImageUrl(null), null);
  assert.equal(eventImageUrl('javascript:alert(1)'), null);
  assert.equal(eventImageUrl('//other.example.test/p.jpg'), null);
});
