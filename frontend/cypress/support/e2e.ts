// cypress/support/e2e.ts
Cypress.on('uncaught:exception', (err) => {
  // Ignorá los errores de hidratación de React
  if (/Hydration failed|React error #418/i.test(err.message)) {
    return false; // no falla el test
  }

  // Para cualquier otro error, que falle
  return true;
});
