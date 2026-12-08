import { http, HttpResponse } from 'msw';
import { urlGraphql } from '../api/base';
import { fetchGraphqlValidado } from './cliente';
import { server } from '../mocks/server';

function responder(body, tipo = 'application/json') {
  const contenido = typeof body === 'string' ? body : JSON.stringify(body);
  server.use(http.post(urlGraphql(), () => new HttpResponse(contenido, {
    headers: { 'Content-Type': tipo },
  })));
}

const ofertasValidas = {
  data: {
    ofertas: {
      destinoId: 'paris',
      vuelos: [{
        id: 'v1',
        aerolinea: 'LATAM',
        origen: 'Santiago (SCL)',
        destino: 'París (CDG)',
        fechaSalida: '2026-12-10',
        fechaRegreso: '2026-12-20',
        escalas: 1,
        precio: 890000,
        moneda: 'CLP',
        asientos: 4,
      }],
      hoteles: [],
    },
  },
};

async function consultar() {
  const respuesta = await fetchGraphqlValidado(urlGraphql(), { method: 'POST', body: '{}' });
  return respuesta.json();
}

test('acepta una respuesta GraphQL con vuelos y hoteles válidos', async () => {
  responder(ofertasValidas, 'application/graphql-response+json');
  await expect(consultar()).resolves.toEqual(ofertasValidas);
});

test('convierte en error una respuesta que no es JSON', async () => {
  responder('hola', 'text/plain');
  const body = await consultar();
  expect(body.errors[0].message).toMatch(/no es JSON/i);
});

test('convierte en error un JSON ilegible', async () => {
  responder('{', 'application/json');
  const body = await consultar();
  expect(body.errors[0].message).toMatch(/JSON válido/i);
});

test('deja pasar un error de GraphQL sin datos', async () => {
  const error = { errors: [{ message: 'falló Cusco' }] };
  responder(error);
  await expect(consultar()).resolves.toEqual(error);
});

test('rechaza ofertas con un formato distinto al esperado', async () => {
  responder({ data: { ofertas: { destinoId: 'paris', vuelos: [{}], hoteles: [] } } });
  const body = await consultar();
  expect(body.errors[0].message).toMatch(/formato esperado/i);
});
