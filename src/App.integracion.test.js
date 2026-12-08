import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApolloProvider } from '@apollo/client/react';
import { graphql, http, HttpResponse } from 'msw';
import App from './App';
import { urlSimularCambio } from './api/base';
import { reiniciarCache } from './api/catalogo';
import { cliente } from './apollo/cliente';
import { reiniciarDatos } from './mocks/datos';
import { server } from './mocks/server';

// Pruebas de flujo con React Testing Library.
// MSW responde REST (/api/destinos, versión y simulación) y GraphQL (OfertasPorDestino).

function mostrar(ruta = '/') {
  window.history.pushState({}, 'prueba', ruta);
  return render(
    <ApolloProvider client={cliente}>
      <App />
    </ApolloProvider>,
  );
}

async function asentar() {
  await act(async () => {
    await new Promise((resolver) => setTimeout(resolver, 0));
  });
}

const errorOriginal = console.error.bind(console);

beforeAll(() => {
  jest.spyOn(console, 'error').mockImplementation((mensaje, ...resto) => {
    if (String(mensaje).includes('not wrapped in act')) return;
    errorOriginal(mensaje, ...resto);
  });
});

afterAll(() => {
  console.error.mockRestore();
});

beforeEach(() => {
  reiniciarDatos();
  reiniciarCache();
});

afterEach(async () => {
  await asentar();
  cleanup();
  reiniciarDatos();
  reiniciarCache();
  await cliente.clearStore();
});

test('lista los destinos que llegan por REST', async () => {
  mostrar('/');
  expect(await screen.findByRole('heading', { name: 'París' })).toBeInTheDocument();
  expect(screen.getByText('Francia · Europa')).toBeInTheDocument();
  expect(screen.getByText('Torre Eiffel')).toBeInTheDocument();
  await asentar();
});

test('la búsqueda y el filtro de región reducen el listado', async () => {
  mostrar('/');
  await screen.findByRole('heading', { name: 'París' });

  await userEvent.type(screen.getByLabelText('Buscar destino'), 'cenote');
  expect(screen.getByRole('heading', { name: 'Cancún' })).toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'París' })).not.toBeInTheDocument();

  await userEvent.clear(screen.getByLabelText('Buscar destino'));
  await userEvent.click(screen.getByRole('button', { name: 'Asia' }));
  expect(screen.getByRole('heading', { name: 'Tokio' })).toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'París' })).not.toBeInTheDocument();
  await asentar();
});

test('abre vuelos y hoteles de un destino', async () => {
  mostrar('/');
  await userEvent.click(await screen.findByRole('link', { name: /París/ }));

  expect(await screen.findByText('Hotel Le Marais')).toBeInTheDocument();
  expect(screen.getByText('Air France')).toBeInTheDocument();

  await userEvent.click(screen.getByRole('link', { name: /^Vuelos/ }));
  expect(await screen.findByRole('heading', { name: 'Vuelos' })).toBeInTheDocument();

  await userEvent.click(screen.getByRole('link', { name: /^Hoteles/ }));
  expect(await screen.findByText('Maison Saint-Germain')).toBeInTheDocument();
  await asentar();
});

test('muestra listados vacíos y cupos agotados', async () => {
  mostrar('/destinos/bariloche');
  expect(await screen.findByText('No hay hoteles disponibles para este destino.')).toBeInTheDocument();
  expect(screen.getByText('Jetsmart')).toBeInTheDocument();

  await asentar();
  cleanup();
  await cliente.clearStore();
  mostrar('/destinos/atacama');
  expect(await screen.findByText('No hay vuelos disponibles para este destino.')).toBeInTheDocument();
  expect(screen.getByText('Desierto Lodge')).toBeInTheDocument();

  await asentar();
  cleanup();
  await cliente.clearStore();
  mostrar('/destinos/rio/vuelos');
  expect(await screen.findByText('Sin cupos')).toBeInTheDocument();
  await asentar();
});

test('el reintento de Cusco recupera vuelos y hoteles al desactivar el error simulado', async () => {
  mostrar('/destinos/cusco');
  expect(await screen.findByRole('heading', { name: 'No pudimos consultar este destino' })).toBeInTheDocument();
  expect(screen.getByText(/error de Cusco está simulado/i)).toBeInTheDocument();

  await userEvent.click(screen.getByRole('button', { name: 'Desactivar error simulado' }));
  await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));

  expect(await screen.findByText('Hotel Monasterio')).toBeInTheDocument();
  expect(screen.getByText('Sky Airline')).toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'No pudimos consultar este destino' })).not.toBeInTheDocument();

  await userEvent.click(screen.getByRole('button', { name: 'Consultar de nuevo' }));
  expect(await screen.findByText('Casa San Blas')).toBeInTheDocument();

  await userEvent.click(screen.getByRole('button', { name: 'Activar error simulado' }));
  expect(await screen.findByRole('heading', { name: 'No pudimos consultar este destino' })).toBeInTheDocument();
  expect(screen.queryByText('Hotel Monasterio')).not.toBeInTheDocument();
  expect(screen.queryByText('Sky Airline')).not.toBeInTheDocument();
  await asentar();
});

test('una ruta desconocida explica que la página no existe', async () => {
  mostrar('/ruta-inexistente');
  expect(await screen.findByRole('heading', { name: 'Esta página no existe' })).toBeInTheDocument();
  await asentar();
});

test('simular un cambio de catálogo actualiza los datos en caché', async () => {
  mostrar('/');
  await screen.findByRole('heading', { name: 'París' });
  await userEvent.click(screen.getByRole('button', { name: 'Simular cambio del catálogo' }));

  expect(await screen.findByText(/El catálogo cambió \(versión 2\)/)).toBeInTheDocument();
  expect(await screen.findByText('Espectáculo en el Moulin Rouge')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Cerrar' }));
  expect(screen.queryByText(/El catálogo cambió \(versión 2\)/)).not.toBeInTheDocument();
  await asentar();
});

test('explica cuando la simulación del catálogo falla', async () => {
  server.use(http.post(urlSimularCambio(), () => new HttpResponse(null, { status: 500 })));
  mostrar('/');
  await screen.findByRole('heading', { name: 'París' });
  await userEvent.click(screen.getByRole('button', { name: 'Simular cambio del catálogo' }));
  expect(await screen.findByRole('alert')).toHaveTextContent(/problema al responder/i);
  await asentar();
});

test('no muestra ofertas si el destino de la respuesta no coincide', async () => {
  server.use(graphql.query('OfertasPorDestino', () => HttpResponse.json({
    data: {
      ofertas: {
        destinoId: 'otro',
        vuelos: [],
        hoteles: [],
      },
    },
  })));
  mostrar('/destinos/paris');
  expect(await screen.findByRole('heading', { name: 'La respuesta no tiene el formato esperado' })).toBeInTheDocument();
  await asentar();
});
