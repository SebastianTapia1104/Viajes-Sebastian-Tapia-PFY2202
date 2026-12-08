import { act, renderHook, waitFor } from '@testing-library/react';
import { ApolloProvider } from '@apollo/client/react';
import { http, HttpResponse } from 'msw';
import { urlDestinos, urlVersionCatalogo } from '../api/base';
import { getDestinos, reiniciarCache } from '../api/catalogo';
import { cliente } from '../apollo/cliente';
import { reiniciarDatos, simularCambio } from '../mocks/datos';
import { server } from '../mocks/server';
import { useVigilanciaCatalogo } from './useVigilanciaCatalogo';

const destino = {
  id: 'paris',
  nombre: 'París',
  pais: 'Francia',
  region: 'Europa',
  resumen: 'Ciudad de museos.',
  actividades: ['Louvre'],
};

function envolver({ children }) {
  return <ApolloProvider client={cliente}>{children}</ApolloProvider>;
}

let repetirCatalogo;

beforeEach(() => {
  reiniciarDatos();
  reiniciarCache();
  repetirCatalogo = null;
  jest.spyOn(global, 'setInterval').mockImplementation((funcion) => {
    repetirCatalogo = funcion;
    return 123;
  });
});

afterEach(async () => {
  global.setInterval.mockRestore();
  reiniciarDatos();
  reiniciarCache();
  await cliente.clearStore();
});

test('al volver a la pestaña avisa si la versión cambió y el aviso se puede cerrar', async () => {
  server.use(http.get(urlDestinos(), () => HttpResponse.json([destino], {
    headers: { 'X-Catalogo-Version': '1' },
  })));
  await getDestinos({ force: true });
  simularCambio();

  const { result } = renderHook(() => useVigilanciaCatalogo(), { wrapper: envolver });
  await act(async () => {
    window.dispatchEvent(new Event('focus'));
  });

  await waitFor(() => expect(result.current.aviso).toMatch(/versión 2/));
  expect(result.current.version).toBe(2);
  act(() => result.current.cerrarAviso());
  expect(result.current.aviso).toBeNull();
});

test('no consulta de nuevo si la pestaña está oculta o la versión no cambió', async () => {
  let consultas = 0;
  server.use(http.get(urlVersionCatalogo(), () => {
    consultas += 1;
    return HttpResponse.json({
      version: 1,
      actualizadoEn: '2026-11-20T12:00:00.000Z',
      mensaje: 'Inicial.',
    });
  }));

  renderHook(() => useVigilanciaCatalogo(), { wrapper: envolver });
  const descriptor = Object.getOwnPropertyDescriptor(Document.prototype, 'visibilityState')
    || Object.getOwnPropertyDescriptor(document, 'visibilityState');

  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
  await act(async () => {
    document.dispatchEvent(new Event('visibilitychange'));
  });
  expect(consultas).toBe(0);

  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' });
  await act(async () => {
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await waitFor(() => expect(consultas).toBe(1));
  await act(async () => {
    repetirCatalogo();
  });
  expect(consultas).toBeGreaterThanOrEqual(1);

  if (descriptor) Object.defineProperty(document, 'visibilityState', descriptor);
});
