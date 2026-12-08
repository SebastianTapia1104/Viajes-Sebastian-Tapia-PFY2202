import { act, renderHook, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { urlDestinos } from '../api/base';
import { getDestinos, leerDestinos, reiniciarCache, TIEMPO_CACHE_MS } from '../api/catalogo';
import { server } from '../mocks/server';
import { useDestinos } from './useDestinos';

const destino = {
  id: 'paris',
  nombre: 'París',
  pais: 'Francia',
  region: 'Europa',
  resumen: 'Ciudad de museos.',
  actividades: ['Louvre'],
};

beforeEach(() => {
  reiniciarCache();
});

afterEach(() => {
  reiniciarCache();
});

test('reintenta la carga y muestra el error si el catálogo no responde', async () => {
  server.use(http.get(urlDestinos(), () => new HttpResponse(null, { status: 500 })));
  const { result } = renderHook(() => useDestinos());

  await waitFor(() => expect(result.current.error).toBeTruthy());
  expect(result.current.destinos).toEqual([]);
  expect(result.current.cargando).toBe(false);

  server.use(http.get(urlDestinos(), () => HttpResponse.json([destino], {
    headers: { 'X-Catalogo-Version': '1' },
  })));
  act(() => result.current.reintentar());
  await waitFor(() => expect(result.current.destinos).toEqual([destino]));
  expect(result.current.error).toBeNull();
});

test('con una copia vencida vuelve a consultar y conserva lo que ya tenía', async () => {
  server.use(http.get(urlDestinos(), () => HttpResponse.json([destino], {
    headers: { 'X-Catalogo-Version': '1' },
  })));
  await getDestinos({ force: true });
  leerDestinos().savedAt = Date.now() - TIEMPO_CACHE_MS - 1;

  const { result } = renderHook(() => useDestinos());
  expect(result.current.actualizando).toBe(true);
  await waitFor(() => expect(result.current.actualizando).toBe(false));
  expect(result.current.destinos).toEqual([destino]);
});

test('ignora la respuesta si el componente ya no está montado o la petición fue reemplazada', async () => {
  let liberar;
  const puerta = new Promise((resolver) => {
    liberar = resolver;
  });
  server.use(http.get(urlDestinos(), async () => {
    await puerta;
    return HttpResponse.json([destino], { headers: { 'X-Catalogo-Version': '1' } });
  }));

  const { unmount } = renderHook(() => useDestinos());
  unmount();

  const reemplazo = getDestinos({ force: true });
  liberar();
  await expect(reemplazo).resolves.toEqual([destino]);
});
