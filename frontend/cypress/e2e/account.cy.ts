import { uniqueEmail } from '../support/utils';

const registerAndLogin = () => {
  const email = uniqueEmail();
  cy.visit('/register');
  cy.get('[data-testid=register-email]').type(email);
  cy.get('[data-testid=register-currency]').clear().type('USD');
  cy.get('[data-testid=register-password]').type('pass1234');
  cy.get('[data-testid=register-confirm-password]').type('pass1234');
  cy.get('[data-testid=register-submit]').click();
  cy.url().should('include', '/dashboard');
  return email;
};

describe('Accounts', () => {
  beforeEach(() => {
    cy.clearCookies();
    cy.clearLocalStorage();
  });

  it('creates a new account and shows it in list', () => {
    registerAndLogin();
    cy.visit('/accounts');
    cy.get('[data-testid=account-name]').type('Checking');
    cy.get('[data-testid=account-type]').select('BANK');
    cy.get('[data-testid=account-initial-balance]').clear().type('100');
    cy.get('[data-testid=account-submit]').click();
    cy.contains('[data-testid^=account-row-Checking]', 'Checking').should('be.visible');
  });

  it('duplicate account name shows backend error', () => {
    registerAndLogin();
    cy.visit('/accounts');

    const create = (name: string) => {
      cy.get('[data-testid=account-name]').clear().type(name);
      cy.get('[data-testid=account-type]').select('BANK');
      cy.get('[data-testid=account-initial-balance]').clear().type('0');
      cy.get('[data-testid=account-submit]').click();
    };

    create('Checking');
    cy.contains('[data-testid^=account-row-Checking]', 'Checking').should('be.visible');
    create('Checking');
    cy.get('[data-testid=account-error]')
      .should('be.visible')
      .and(($el) => {
        expect($el.text().trim().length).to.be.greaterThan(0);
      });
  });
});
