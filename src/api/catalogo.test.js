import { http, HttpResponse } from 'msw';
import { urlDestinos, urlVersionCatalogo } from './base';
import {
  getDestinos,
  invalidarDestinos,
  leerDestinos,
  reiniciarCache,
  revisarVersion,
} from './catalogo';
import { server } from '../mocks/server';

const destino = {
  id: 'paris',
  nombre: 'París',
  pais: 'Francia',
  region: 'Europa',
  resumen: 'Ciudad de museos.',
  actividades: ['Louvre'],
};

function destinos(body, init) {
  server.use(http.get(urlDestinos(), () => HttpResponse.json(body, init)));
}

beforeEach(() => {
  reiniciarCache();
});

afterEach(() => {
  reiniciarCache();
});

test('guarda el listado solo cuando el JSON tiene el formato esperado', async () => {
  destinos([destino], { headers: { 'X-Catalogo-Version': '1' } });

  const data = await getDestinos({ force: true });
  expect(data).toEqual([destino]);
  expect(leerDestinos().data).toEqual([destino]);
  expect(leerDestinos().version).toBe(1);
});

test('no guarda en caché una respuesta exitosa con formato incorrecto', async () => {
  destinos([{ id: 'paris' }]);
  await expect(getDestinos({ force: true })).rejects.toThrow(/formato esperado/);
  expect(leerDestinos()).toBeNull();
});

test('no guarda en caché una respuesta que no es JSON', async () => {
  server.use(http.get(urlDestinos(), () => new HttpResponse('hola', {
    headers: { 'Content-Type': 'text/plain' },
  })));
  await expect(getDestinos({ force: true })).rejects.toThrow(/no es JSON/);
  expect(leerDestinos()).toBeNull();
});

test('reutiliza la caché vigente y la descarta si cambia la versión', async () => {
  let consultas = 0;
  server.use(
    http.get(urlDestinos(), () => {
      consultas += 1;
      return HttpResponse.json([destino], { headers: { 'X-Catalogo-Version': '1' } });
    }),
    http.get(urlVersionCatalogo(), () => HttpResponse.json({
      version: 2,
      actualizadoEn: '2026-11-20T15:00:00.000Z',
      mensaje: 'París cambió.',
    })),
  );

  await getDestinos({ force: true });
  await getDestinos();
  expect(consultas).toBe(1);

  const cambio = await revisarVersion();
  expect(cambio).toEqual({ version: 2, mensaje: 'París cambió.' });
  expect(leerDestinos()).toBeNull();
});

test('invalidarDestinos obliga a consultar de nuevo', async () => {
  destinos([destino], { headers: { 'X-Catalogo-Version': '3' } });
  await getDestinos({ force: true });
  invalidarDestinos(4);
  expect(leerDestinos()).toBeNull();
});
