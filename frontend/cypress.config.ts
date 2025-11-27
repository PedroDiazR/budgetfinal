// cypress.config.ts
import { defineConfig } from 'cypress';

export default defineConfig({
  e2e: {
    baseUrl: 'http://localhost:3000',           // local; en CI lo pisás con --config baseUrl=...
    specPattern: 'cypress/e2e/**/*.cy.ts',
    supportFile: 'cypress/support/e2e.ts',
    video: false,

    // 🔧 subimos los timeouts para entorno QA en Azure
    defaultCommandTimeout: 30000,               // 30s para cy.get, cy.url, etc.
    pageLoadTimeout: 60000,                     // 60s para cargas de página
    retries: {
      runMode: 1,                               // 1 retry extra en CI
      openMode: 0,
    },
  },
});
