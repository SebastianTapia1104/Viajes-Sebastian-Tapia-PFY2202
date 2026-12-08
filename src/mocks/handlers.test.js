import { urlDestinos, urlGraphql, urlVersionCatalogo } from '../api/base';
import { reiniciarDatos, ofertasDe, simularCambio } from './datos';

const consulta = `
  query OfertasPorDestino($destinoId: ID!) {
    ofertas(destinoId: $destinoId) { destinoId }
  }
`;

beforeEach(() => {
  reiniciarDatos();
});

afterEach(() => {
  reiniciarDatos();
  process.env.NODE_ENV = 'test';
});

async function graphql(variables) {
  const respuesta = await fetch(urlGraphql(), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      query: consulta,
      operationName: 'OfertasPorDestino',
      variables,
    }),
  });
  return respuesta.json();
}

test('el mock espera fuera de las pruebas y publica la versión del catálogo', async () => {
  process.env.NODE_ENV = 'development';
  const respuesta = await fetch(urlDestinos());
  expect(respuesta.headers.get('X-Catalogo-Version')).toBe('1');

  const version = await fetch(urlVersionCatalogo());
  await expect(version.json()).resolves.toMatchObject({ version: 1 });
});

test('GraphQL exige un destino y rechaza uno que no existe', async () => {
  await expect(graphql({})).resolves.toMatchObject({
    errors: [{ message: expect.stringMatching(/indicar un destino/i) }],
  });
  await expect(graphql({ destinoId: 'lima' })).resolves.toMatchObject({
    errors: [{ message: expect.stringMatching(/No existe el destino/i) }],
  });
});

test('ofertasDe copia la oferta y simularCambio deja de repetir la actividad', () => {
  expect(ofertasDe('lima')).toBeNull();
  const primera = simularCambio();
  expect(primera.version).toBe(2);
  expect(ofertasDe('paris').vuelos[0].asientos).toBe(5);

  for (let vez = 0; vez < 6; vez += 1) simularCambio();
  const paris = ofertasDe('paris');
  expect(paris.vuelos[0].asientos).toBe(0);
  expect(paris.hoteles[0].precioNoche).toBeGreaterThan(145000);
});
