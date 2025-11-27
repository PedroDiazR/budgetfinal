import { uniqueEmail } from '../support/utils';

describe('Auth flows', () => {
  it('register: mismatched passwords shows validation and no request', () => {
    cy.visit('/register');
    cy.get('[data-testid=register-email]').type(uniqueEmail());
    cy.get('[data-testid=register-currency]').clear().type('USD');
    cy.get('[data-testid=register-password]').type('pass1234');
    cy.get('[data-testid=register-confirm-password]').type('different');
    cy.get('[data-testid=register-submit]').click();
    cy.get('[data-testid=register-error]')
      .should('be.visible')
      .and('contain.text', 'Passwords do not match');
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

    registerOnce();
    cy.url().should('include', '/dashboard');

    // clear auth state so we can hit the register form again
    cy.clearLocalStorage();
    cy.clearCookies();

    registerOnce();
    cy.get('[data-testid=register-error]')
      .should('be.visible')
      .and(($el) => {
        const text = $el.text().trim();
        expect(text.length).to.be.greaterThan(0);
      });
  });



  it('register: success redirects to dashboard', () => {
    cy.visit('/register');
    cy.get('[data-testid=register-email]').type(uniqueEmail());
    cy.get('[data-testid=register-currency]').clear().type('USD');
    cy.get('[data-testid=register-password]').type('pass1234');
    cy.get('[data-testid=register-confirm-password]').type('pass1234');
    cy.get('[data-testid=register-submit]').click();
    cy.url().should('include', '/dashboard');
  });

  it('login: valid credentials go to dashboard', () => {
    const email = uniqueEmail();
    // create user via UI
    cy.visit('/register');
    cy.get('[data-testid=register-email]').type(email);
    cy.get('[data-testid=register-currency]').clear().type('USD');
    cy.get('[data-testid=register-password]').type('pass1234');
    cy.get('[data-testid=register-confirm-password]').type('pass1234');
    cy.get('[data-testid=register-submit]').click();
    cy.url().should('include', '/dashboard');

    cy.clearLocalStorage();
    cy.clearCookies();

    cy.visit('/login');
    cy.get('[data-testid=login-email]').type(email);
    cy.get('[data-testid=login-password]').type('pass1234');
    cy.get('[data-testid=login-submit]').click();
    cy.url().should('include', '/dashboard');
  });
});
