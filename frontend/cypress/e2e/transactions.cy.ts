import { uniqueEmail } from '../support/utils';

const setupUserAndAccount = () => {
  register();
  createAccount('Main', 'BANK', 100);
};

const register = () => {
  cy.visit('/register');
  cy.get('[data-testid=register-email]').type(uniqueEmail());
  cy.get('[data-testid=register-currency]').clear().type('USD');
  cy.get('[data-testid=register-password]').type('pass1234');
  cy.get('[data-testid=register-confirm-password]').type('pass1234');
  cy.get('[data-testid=register-submit]').click();
  cy.url().should('include', '/dashboard');
};

const createAccount = (name: string, type: string, initial: number) => {
  cy.visit('/accounts');
  cy.get('[data-testid=account-name]').type(name);
  cy.get('[data-testid=account-type]').select(type);
  cy.get('[data-testid=account-initial-balance]').clear().type(String(initial));
  cy.get('[data-testid=account-submit]').click();
  cy.contains('[data-testid^=account-row-' + name + ']', name).should('be.visible');
};

const createTransaction = (type: 'INCOME' | 'EXPENSE', amount: number, description: string) => {
  cy.visit('/transactions');
  cy.get('[data-testid=tx-account]').select('Main');
  cy.get('[data-testid=tx-category]').select(''); // uncategorized
  cy.get('[data-testid=tx-type]').select(type);
  cy.get('[data-testid=tx-amount]').clear().type(String(amount));
  cy.get('[data-testid=tx-description]').clear().type(description);
  cy.get('[data-testid=tx-submit]').click();
};

describe('Transactions & Reports', () => {
  beforeEach(() => {
    cy.clearCookies();
    cy.clearLocalStorage();
  });

  it('creates income and expense, balance and dashboard reflect totals', () => {
    setupUserAndAccount();

    createTransaction('INCOME', 50, 'Bonus');
    createTransaction('EXPENSE', 20, 'Fee');

    // Accounts balance: 100 + 50 - 20 = 130
    cy.visit('/accounts');
    cy.contains('[data-testid^=account-row-Main]', 'Main')
      .find('[data-testid=account-balance]')
      .should('contain', '130');

    // Dashboard totals
    cy.visit('/dashboard');
    cy.get('[data-testid=dashboard-total-incomes]').should('contain', '50');
    cy.get('[data-testid=dashboard-total-expenses]').should('contain', '20');
    cy.get('[data-testid=dashboard-net-balance]').should('contain', '30');

    // Category breakdown
    cy.get('[data-testid^=category-row]')
      .first()
      .find('[data-testid=category-net]')
      .should('exist');
  });
});
