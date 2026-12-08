import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { ListaDestinos } from './ListaDestinos';

const paris = {
  id: 'paris',
  nombre: 'París',
  pais: 'Francia',
  region: 'Europa',
  resumen: 'Museos y cafés.',
  actividades: ['Torre Eiffel'],
};

function mostrar(props) {
  return render(
    <MemoryRouter>
      <ListaDestinos
        destinos={[paris]}
        cargando={false}
        actualizando={false}
        error={null}
        reintentar={() => {}}
        {...props}
      />
    </MemoryRouter>,
  );
}

test('buscar no recarga la página y un texto sin coincidencias deja el listado vacío', async () => {
  mostrar();
  fireEvent.submit(screen.getByRole('search'));
  await userEvent.type(screen.getByLabelText('Buscar destino'), 'cenote');
  expect(screen.getByText('No hay destinos que coincidan con la búsqueda.')).toBeInTheDocument();
});

test('un error con destinos todavía visibles ofrece reintentar', async () => {
  const reintentar = jest.fn();
  mostrar({
    actualizando: true,
    error: { name: 'HttpError', message: 'El servicio tuvo un problema al responder.' },
    reintentar,
  });

  expect(screen.getByText('Actualizando destinos...')).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'París' })).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
  expect(reintentar).toHaveBeenCalled();
});

test.each([
  ['FormatError', 'La respuesta no tiene el formato esperado'],
  ['NetworkError', 'No pudimos conectar con el catálogo'],
  ['HttpError', 'No pudimos cargar los destinos'],
])('el error %s explica qué falló cuando no hay destinos', (name, titulo) => {
  mostrar({
    destinos: [],
    error: { name, message: 'detalle' },
  });
  expect(screen.getByRole('heading', { name: titulo })).toBeInTheDocument();
  expect(screen.getByText('detalle')).toBeInTheDocument();
});
