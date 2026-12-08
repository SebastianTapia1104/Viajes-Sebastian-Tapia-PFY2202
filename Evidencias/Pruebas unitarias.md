# Pruebas unitarias

Comando:

```text
npm test -- --coverage --watchAll=false
```

Resultado:

```text
PASS src/api/catalogo.test.js
PASS src/api/base.test.js
PASS src/api/catalogo.errores.test.js
PASS src/formato.test.js
PASS src/App.test.js
PASS src/hooks/useDestinos.test.js
PASS src/mocks/handlers.test.js
PASS src/api/validacion.test.js
PASS src/components/ListaDestinos.test.js
PASS src/apollo/cliente.test.js
PASS src/hooks/useVigilanciaCatalogo.test.js
PASS src/App.integracion.test.js

=============================== Coverage summary ===============================
Statements   : 98.13% ( 421/429 )
Branches     : 95.78% ( 318/332 )
Functions    : 97.03% ( 131/135 )
Lines        : 99.47% ( 378/380 )
================================================================================

Test Suites: 12 passed, 12 total
Tests:       47 passed, 47 total
Snapshots:   0 total
Time:        11.539 s
Ran all test suites.
```

Las pruebas end to end están en `cypress/e2e/viajes.cy.js` y se ejecutan con `npm run e2e` mientras `npm start` está en marcha.
