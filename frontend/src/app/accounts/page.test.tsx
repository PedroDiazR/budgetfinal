// frontend/src/app/accounts/page.test.tsx
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import AccountsPage from './page';
import { ApiClientError } from '@/lib/apiClient';

const mockGetAccounts = jest.fn();
const mockGetAccountSummaries = jest.fn();
const mockCreateAccount = jest.fn();

jest.mock('@/lib/apiClient', () => {
  const actual = jest.requireActual('@/lib/apiClient');
  return {
    ...actual,
    getAccounts: (...args: any[]) => mockGetAccounts(...args),
    getAccountSummaries: (...args: any[]) => mockGetAccountSummaries(...args),
    createAccount: (...args: any[]) => mockCreateAccount(...args),
  };
});

// Simplify wrappers
jest.mock('@/components/ProtectedRoute', () => ({
  ProtectedRoute: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
jest.mock('@/components/AppShell', () => ({
  AppShell: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

describe('AccountsPage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockGetAccounts.mockResolvedValue([]);
    mockGetAccountSummaries.mockResolvedValue([]);
  });

  it('shows backend error when createAccount rejects (e.g., duplicate name)', async () => {
    mockCreateAccount.mockRejectedValueOnce(
      new ApiClientError('Account name already exists.', 400)
    );

    render(<AccountsPage />);
    const user = userEvent.setup();

    // wait for initial load
    await waitFor(() => expect(mockGetAccounts).toHaveBeenCalled());

    const newAccountForm = screen.getByText(/new account/i).closest('section')?.querySelector('form');
    if (!newAccountForm) throw new Error('New account form not found');
    const getField = (labelText: RegExp | string) => {
      const label = within(newAccountForm).getByText(labelText, { selector: 'label' });
      const field = label.parentElement?.querySelector('input, select, textarea') as
        | HTMLInputElement
        | HTMLSelectElement
        | HTMLTextAreaElement
        | null;
      if (!field) throw new Error(`Field for label ${labelText} not found`);
      return field;
    };

    await user.type(getField(/^name$/i), 'Checking');
    await user.selectOptions(getField(/^type$/i), 'BANK');
    const initialBalance = getField(/initial balance/i) as HTMLInputElement;
    await user.clear(initialBalance);
    await user.type(initialBalance, '0');
    await user.click(within(newAccountForm).getByRole('button', { name: /create account/i }));

    await waitFor(() => {
      expect(mockCreateAccount).toHaveBeenCalledWith({
        name: 'Checking',
        type: 'BANK',
        initial_balance: 0,
      });
      expect(screen.getByText(/account name already exists/i)).toBeInTheDocument();
    });
  });

  it('creates an account successfully and does not show an error', async () => {
    mockCreateAccount.mockResolvedValueOnce({ id: 1 });

    render(<AccountsPage />);
    const user = userEvent.setup();

    await waitFor(() => expect(mockGetAccounts).toHaveBeenCalled());

    const newAccountForm = screen.getByText(/new account/i).closest('section')?.querySelector('form');
    if (!newAccountForm) throw new Error('New account form not found');
    const getField = (labelText: RegExp | string) => {
      const label = within(newAccountForm).getByText(labelText, { selector: 'label' });
      const field = label.parentElement?.querySelector('input, select, textarea') as
        | HTMLInputElement
        | HTMLSelectElement
        | HTMLTextAreaElement
        | null;
      if (!field) throw new Error(`Field for label ${labelText} not found`);
      return field;
    };

    await user.type(getField(/^name$/i), 'Savings');
    await user.selectOptions(getField(/^type$/i), 'BANK');
    const initialBalance = getField(/initial balance/i) as HTMLInputElement;
    await user.clear(initialBalance);
    await user.type(initialBalance, '100');
    await user.click(within(newAccountForm).getByRole('button', { name: /create account/i }));

    await waitFor(() => {
      expect(mockCreateAccount).toHaveBeenCalledWith({
        name: 'Savings',
        type: 'BANK',
        initial_balance: 100,
      });
    });
    expect(screen.queryByText(/account name already exists/i)).not.toBeInTheDocument();
  });
});
