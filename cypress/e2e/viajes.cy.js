/* eslint-disable no-undef */
// Cypress aporta describe, it y cy. El servicio mock de la aplicación
// responde REST y GraphQL mientras estas pruebas recorren la pantalla.

const inicio = '/Viajes-Sebastian-Tapia-PFY2202/';

describe('Viajes Machapa - Pruebas E2E con MSW', () => {
  beforeEach(() => {
    cy.visit(inicio);
  });

  it('muestra los destinos que llegan del catálogo', () => {
    cy.contains('h1', 'Viajes Machapa').should('be.visible');
    cy.contains('h3', 'París').should('be.visible');
    cy.contains('Francia').should('be.visible');
    cy.contains('h3', 'Cusco').should('be.visible');
    cy.contains('button', 'Europa').should('be.visible');
  });

  it('busca un destino y después filtra por región', () => {
    cy.get('#busqueda').type('cenote');
    cy.contains('h3', 'Cancún').should('be.visible');
    cy.contains('h3', 'París').should('not.exist');

    cy.contains('button', 'Asia').click();
    cy.contains('No hay destinos que coincidan con la búsqueda.').should('be.visible');

    cy.get('#busqueda').clear();
    cy.contains('h3', 'Tokio').should('be.visible');
    cy.contains('h3', 'París').should('not.exist');
  });

  it('abre un destino y revisa sus vuelos y hoteles', () => {
    cy.contains('h3', 'París').click();
    cy.contains('h2', 'París').should('be.visible');
    cy.contains('Hotel Le Marais').should('be.visible');
    cy.contains('Air France').should('be.visible');

    cy.contains('a', 'Vuelos').click();
    cy.contains('LATAM').should('be.visible');
    cy.contains('a', 'Hoteles').click();
    cy.contains('Maison Saint-Germain').should('be.visible');
  });

  it('recupera los vuelos y hoteles de Cusco al desactivar el error', () => {
    cy.contains('h3', 'Cusco').click();
    cy.contains('h3', 'No pudimos consultar este destino').should('be.visible');
    cy.contains('No pudimos consultar vuelos y hoteles para Cusco').should('be.visible');

    cy.contains('button', 'Desactivar error simulado').click();
    cy.contains('button', 'Reintentar').click();
    cy.contains('Hotel Monasterio').should('be.visible');
    cy.contains('Sky Airline').should('be.visible');

    cy.contains('button', 'Activar error simulado').click();
    cy.contains('h3', 'No pudimos consultar este destino').should('be.visible');
    cy.contains('Hotel Monasterio').should('not.exist');
  });
});
