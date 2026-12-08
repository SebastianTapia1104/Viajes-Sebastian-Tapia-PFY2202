import { basePublica, urlDestinos, urlGraphql, urlSimularCambio, urlVersionCatalogo } from './base';

test('arma las rutas del catálogo y de GraphQL desde la carpeta pública', () => {
  const anterior = process.env.PUBLIC_URL;
  process.env.PUBLIC_URL = '/Viajes-Sebastian-Tapia-PFY2202/';

  expect(basePublica()).toBe('/Viajes-Sebastian-Tapia-PFY2202');
  expect(urlDestinos()).toBe('/Viajes-Sebastian-Tapia-PFY2202/api/destinos');
  expect(urlVersionCatalogo()).toBe('/Viajes-Sebastian-Tapia-PFY2202/api/catalogo/version');
  expect(urlSimularCambio()).toBe('/Viajes-Sebastian-Tapia-PFY2202/api/catalogo/simular-cambio');
  expect(urlGraphql()).toBe('/Viajes-Sebastian-Tapia-PFY2202/graphql');

  process.env.PUBLIC_URL = '';
  expect(basePublica()).toBe('');
  expect(urlDestinos()).toBe('/api/destinos');

  process.env.PUBLIC_URL = anterior;
});
