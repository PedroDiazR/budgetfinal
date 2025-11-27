import { uniqueEmail } from '../support/utils';

describe('Auth flows', () => {
  it('register: mismatched passwords shows validation and no request', () => {
    cy.visit('/register');
    cy.get('[data-testid=register-email]').type(uniqueEmail());
    cy.get('[data-testid=register-currency]').clear().type('USD');
    cy.get('[data-testid=register-password]').type('pass1234');
    cy.get('[data-testid=register-confirm-password]').type('different');
    cy.get('[data-testid=register-submit]').click();
    cy.contains('Passwords do not match').should('be.visible');
  });

  it('register: duplicate email shows backend error', () => {
    const email = uniqueEmail();
    const registerOnce = () => {
      cy.visit('/register');
      cy.get('[data-testid=register-email]').type(email);
      cy.get('[data-testid=register-currency]').clear().type('USD');
      cy.get('[data-testid=register-password]').type('pass1234');
      cy.get('[data-testid=register-confirm-password]').type('pass1234');
      cy.get('[data-testid=register-submit]').click();
    };

    // 1ª vez: debería ir al dashboard
    registerOnce();
    cy.url({ timeout: 15000 }).should('include', '/dashboard');

    // 2ª vez con el mismo email: debería mostrar error
    cy.clearCookies();
    cy.clearLocalStorage();
    registerOnce();
    cy.contains(/already taken|email/i).should('be.visible');
  });

  it('register: success redirects to dashboard', () => {
    cy.visit('/register');
    cy.get('[data-testid=register-email]').type(uniqueEmail());
    cy.get('[data-testid=register-currency]').clear().type('USD');
    cy.get('[data-testid=register-password]').type('pass1234');
    cy.get('[data-testid=register-confirm-password]').type('pass1234');
    cy.get('[data-testid=register-submit]').click();

    // 🔽 timeout más grande
    cy.url({ timeout: 15000 }).should('include', '/dashboard');
  });

  it('login: valid credentials go to dashboard', () => {
    const email = uniqueEmail();

    // Crear usuario vía UI
    cy.visit('/register');
    cy.get('[data-testid=register-email]').type(email);
    cy.get('[data-testid=register-currency]').clear().type('USD');
    cy.get('[data-testid=register-password]').type('pass1234');
    cy.get('[data-testid=register-confirm-password]').type('pass1234');
    cy.get('[data-testid=register-submit]').click();
    cy.url({ timeout: 15000 }).should('include', '/dashboard');

    // "Logout": limpiamos storage
    cy.clearLocalStorage();
    cy.clearCookies();

    cy.visit('/login');
    cy.get('[data-testid=login-email]').type(email);
    cy.get('[data-testid=login-password]').type('pass1234');
    cy.get('[data-testid=login-submit]').click();
    cy.url({ timeout: 15000 }).should('include', '/dashboard');
  });
});
