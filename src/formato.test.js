import { render, screen } from '@testing-library/react';
import { fecha, pesos } from './formato';
import { PanelHoteles, PanelVuelos } from './components/Paneles';

test('formatea pesos chilenos y fechas, y deja el texto si no es una fecha', () => {
  expect(pesos(210000)).toMatch(/210\.000/);
  expect(fecha('2026-12-02')).toMatch(/2026/);
  expect(fecha('sin-fecha')).toBe('sin-fecha');
});

test('un cupo se lee en singular', () => {
  render(<PanelVuelos vuelos={[{
    id: 'v1',
    aerolinea: 'Sky Airline',
    origen: 'Santiago (SCL)',
    destino: 'Cusco (CUZ)',
    fechaSalida: '2026-12-02',
    fechaRegreso: '2026-12-09',
    escalas: 0,
    precio: 390000,
    moneda: 'CLP',
    asientos: 1,
  }]}
  />);
  render(<PanelHoteles hoteles={[{
    id: 'h1',
    nombre: 'Casa San Blas',
    zona: 'San Blas',
    estrellas: 3,
    fechaEntrada: '2026-12-02',
    fechaSalida: '2026-12-09',
    precioNoche: 88000,
    moneda: 'CLP',
    habitaciones: 1,
    regimen: 'Solo alojamiento',
  }]}
  />);

  expect(screen.getByText('Disponible · 1 asiento')).toBeInTheDocument();
  expect(screen.getByText('Disponible · 1 habitación')).toBeInTheDocument();
});
