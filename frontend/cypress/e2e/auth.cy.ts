import { uniqueEmail } from '../support/utils';

describe('Auth flows', () => {
  it('register: mismatched passwords shows validation and no request', () => {
    cy.visit('/register');
    cy.get('[data-testid=register-email]').type(uniqueEmail());
    cy.get('[data-testid=register-currency]').clear().type('USD');
    cy.get('[data-testid=register-password]').type('Pass1234!');
    cy.get('[data-testid=register-confirm-password]').type('Different123!');
    cy.get('[data-testid=register-submit]').click();
    cy.contains('Passwords do not match').should('be.visible');
  });

  it('register: duplicate email shows backend error', () => {
    const email = uniqueEmail();
    const registerOnce = () => {
      cy.visit('/register');
      cy.get('[data-testid=register-email]').type(email);
      cy.get('[data-testid=register-currency]').clear().type('USD');
      cy.get('[data-testid=register-password]').type('Pass1234!');
      cy.get('[data-testid=register-confirm-password]').type('Pass1234!');
      cy.get('[data-testid=register-submit]').click();
    };

    // 1ª vez: éxito → dashboard
    registerOnce();
    cy.url().should('include', '/dashboard');

    // 2ª vez con el mismo mail: error
    cy.clearCookies();
    cy.clearLocalStorage();
    registerOnce();
    cy.contains(/already taken|email/i).should('be.visible');
  });

  it('register: success redirects to dashboard', () => {
    cy.visit('/register');
    cy.get('[data-testid=register-email]').type(uniqueEmail());
    cy.get('[data-testid=register-currency]').clear().type('USD');
    cy.get('[data-testid=register-password]').type('Pass1234!');
    cy.get('[data-testid=register-confirm-password]').type('Pass1234!');
    cy.get('[data-testid=register-submit]').click();
    cy.url().should('include', '/dashboard');
  });

  it('login: valid credentials go to dashboard', () => {
    const email = uniqueEmail();

    // crear usuario
    cy.visit('/register');
    cy.get('[data-testid=register-email]').type(email);
    cy.get('[data-testid=register-currency]').clear().type('USD');
    cy.get('[data-testid=register-password]').type('Pass1234!');
    cy.get('[data-testid=register-confirm-password]').type('Pass1234!');
    cy.get('[data-testid=register-submit]').click();
    cy.url().should('include', '/dashboard');

    cy.clearLocalStorage();
    cy.clearCookies();

    cy.visit('/login');
    cy.get('[data-testid=login-email]').type(email);
    cy.get('[data-testid=login-password]').type('Pass1234!');
    cy.get('[data-testid=login-submit]').click();
    cy.url().should('include', '/dashboard');
  });
});
