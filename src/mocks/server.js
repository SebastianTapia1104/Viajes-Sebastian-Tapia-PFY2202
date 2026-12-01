import { setupServer } from 'msw/node';
import { handlers } from './handlers';

// El mismo conjunto de respuestas que usa el navegador.
// Jest intercepta REST y GraphQL sin levantar el service worker.
export const server = setupServer(...handlers);
