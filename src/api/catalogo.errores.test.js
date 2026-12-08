import { delay, http, HttpResponse } from 'msw';
import { urlDestinos, urlSimularCambio, urlVersionCatalogo } from './base';
import {
  getDestinos,
  invalidarDestinos,
  leerDestinos,
  leerVersionLocal,
  reiniciarCache,
  revisarVersion,
  simularCambioCatalogo,
  TIEMPO_CACHE_MS,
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

const versionValida = {
  version: 2,
  actualizadoEn: '2026-11-20T15:00:00.000Z',
  mensaje: 'París cambió.',
};

beforeEach(() => {
  reiniciarCache();
});

afterEach(() => {
  reiniciarCache();
});

test('traduce los errores HTTP, de red y de JSON del listado', async () => {
  server.use(http.get(urlDestinos(), () => HttpResponse.error()));
  await expect(getDestinos({ force: true })).rejects.toMatchObject({ name: 'NetworkError' });

  server.use(http.get(urlDestinos(), () => new HttpResponse(null, { status: 404 })));
  await expect(getDestinos({ force: true })).rejects.toThrow('No encontramos la información solicitada.');

  server.use(http.get(urlDestinos(), () => new HttpResponse(null, { status: 500 })));
  await expect(getDestinos({ force: true })).rejects.toThrow('El servicio tuvo un problema al responder.');

  server.use(http.get(urlDestinos(), () => new HttpResponse(null, { status: 400 })));
  await expect(getDestinos({ force: true })).rejects.toThrow('La consulta no es válida.');

  server.use(http.get(urlDestinos(), () => new HttpResponse(null, { status: 418 })));
  await expect(getDestinos({ force: true })).rejects.toThrow(/error \(418\)/);

  server.use(http.get(urlDestinos(), () => new HttpResponse('ups', {
    status: 502,
    headers: { 'Content-Type': 'text/plain' },
  })));
  await expect(getDestinos({ force: true })).rejects.toThrow(/error \(502\)/);

  server.use(http.get(urlDestinos(), () => new HttpResponse('{', {
    status: 500,
    headers: { 'Content-Type': 'application/json' },
  })));
  await expect(getDestinos({ force: true })).rejects.toThrow(/problema al responder/);

  server.use(http.get(urlDestinos(), () => new HttpResponse('{', {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  })));
  await expect(getDestinos({ force: true })).rejects.toThrow(/JSON válido/);
  expect(leerDestinos()).toBeNull();
});

test('comparte la petición en curso y descarta la que quedó antigua', async () => {
  let consultas = 0;
  let liberar;
  const puerta = new Promise((resolver) => {
    liberar = resolver;
  });
  server.use(http.get(urlDestinos(), async () => {
    consultas += 1;
    await puerta;
    return HttpResponse.json([destino], { headers: { 'X-Catalogo-Version': '1' } });
  }));

  const primera = getDestinos({ force: true });
  const compartida = getDestinos();
  expect(compartida).toBe(primera);
  const tercera = getDestinos({ force: true });
  liberar();

  await expect(primera).rejects.toThrow(/reemplazada/);
  await expect(tercera).resolves.toEqual([destino]);
  expect(consultas).toBe(2);
  expect(leerDestinos().version).toBe(1);
});

test('guarda el listado aunque la respuesta no traiga versión', async () => {
  server.use(http.get(urlDestinos(), () => HttpResponse.json([destino])));
  await getDestinos({ force: true });
  expect(leerDestinos().version).toBeNull();
  expect(leerVersionLocal()).toBeNull();
});

test('la primera revisión solo registra la versión y una igual no cambia la caché', async () => {
  server.use(http.get(urlVersionCatalogo(), () => HttpResponse.json({
    version: 4,
    actualizadoEn: '2026-11-20T12:00:00.000Z',
  })));
  await expect(revisarVersion()).resolves.toBeNull();
  expect(leerVersionLocal()).toBe(4);

  server.use(http.get(urlVersionCatalogo(), () => HttpResponse.json({
    version: 4,
    actualizadoEn: '2026-11-20T12:00:00.000Z',
    mensaje: 'Sin cambios.',
  })));
  await expect(revisarVersion()).resolves.toBeNull();
});

test('una revisión sin mensaje igual invalida la caché vencida', async () => {
  server.use(http.get(urlDestinos(), () => HttpResponse.json([destino], {
    headers: { 'X-Catalogo-Version': '1' },
  })));
  await getDestinos({ force: true });
  leerDestinos().savedAt = Date.now() - TIEMPO_CACHE_MS - 1;

  server.use(http.get(urlVersionCatalogo(), () => HttpResponse.json({
    version: 5,
    actualizadoEn: '2026-11-21T12:00:00.000Z',
  })));
  await expect(revisarVersion()).resolves.toEqual({ version: 5, mensaje: '' });
  expect(leerDestinos()).toBeNull();
});

test('la revisión explica un HTTP, un formato inválido y una petición reemplazada', async () => {
  server.use(http.get(urlVersionCatalogo(), () => new HttpResponse(null, { status: 404 })));
  await expect(revisarVersion()).rejects.toThrow('No encontramos la información solicitada.');

  server.use(http.get(urlVersionCatalogo(), () => HttpResponse.json({ version: 0 })));
  await expect(revisarVersion()).rejects.toThrow(/versión del catálogo/);

  let liberar;
  const puerta = new Promise((resolver) => {
    liberar = resolver;
  });
  server.use(http.get(urlVersionCatalogo(), async () => {
    await puerta;
    return HttpResponse.json(versionValida);
  }));
  const pendiente = revisarVersion();
  await delay(0);
  invalidarDestinos(8);
  liberar();
  await expect(pendiente).resolves.toBeNull();
});

test('simular el cambio valida la confirmación y el error del servicio', async () => {
  server.use(http.post(urlSimularCambio(), () => HttpResponse.json({ version: 2 })));
  await expect(simularCambioCatalogo()).rejects.toThrow(/confirmación/);

  server.use(http.post(urlSimularCambio(), () => new HttpResponse(null, { status: 400 })));
  await expect(simularCambioCatalogo()).rejects.toThrow('La consulta no es válida.');

  server.use(http.post(urlSimularCambio(), () => HttpResponse.json({
    version: 3,
    actualizadoEn: '2026-11-22T12:00:00.000Z',
    mensaje: 'Listo.',
  })));
  await expect(simularCambioCatalogo()).resolves.toMatchObject({ version: 3, mensaje: 'Listo.' });
});
