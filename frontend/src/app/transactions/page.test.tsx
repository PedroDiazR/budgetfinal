// frontend/src/app/transactions/page.test.tsx
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import TransactionsPageClient from './TransactionsPageClient';
import { ApiClientError } from '@/lib/apiClient';

const pushMock = jest.fn();
const replaceMock = jest.fn();
jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock, replace: replaceMock }),
  useSearchParams: () => ({ get: () => null }),
}));

const mockGetAccounts = jest.fn();
const mockGetCategories = jest.fn();
const mockGetTransactions = jest.fn();
const mockCreateTransaction = jest.fn();

jest.mock('@/lib/apiClient', () => {
  const actual = jest.requireActual('@/lib/apiClient');
  return {
    ...actual,
    getAccounts: (...args: any[]) => mockGetAccounts(...args),
    getCategories: (...args: any[]) => mockGetCategories(...args),
    getTransactions: (...args: any[]) => mockGetTransactions(...args),
    createTransaction: (...args: any[]) => mockCreateTransaction(...args),
  };
});

// Simplify wrappers that otherwise render shell/route logic
jest.mock('@/components/ProtectedRoute', () => ({
  ProtectedRoute: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
jest.mock('@/components/AppShell', () => ({
  AppShell: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

describe('TransactionsPageClient', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockGetAccounts.mockResolvedValue([{ id: 1, name: 'Main', type: 'BANK', initial_balance: 0 }]);
    mockGetCategories.mockResolvedValue([{ id: 10, name: 'Food', color: '#f00' }]);
    mockGetTransactions.mockResolvedValue([]);
  });

  it('shows backend error when createTransaction rejects (e.g., invalid amount)', async () => {
    mockCreateTransaction.mockRejectedValueOnce(new ApiClientError('Amount must be greater than zero.', 400));
    render(<TransactionsPageClient />);
    const user = userEvent.setup();

    // wait for initial data load
    await waitFor(() => expect(mockGetAccounts).toHaveBeenCalled());

    const newTxForm =
      screen.getByText(/new transaction/i).closest('section')?.querySelector('form');
    if (!newTxForm) {
      throw new Error('New transaction form not found');
    }
    const getField = (labelText: RegExp | string) => {
      const label = within(newTxForm).getByText(labelText, { selector: 'label' });
      const field = label.parentElement?.querySelector('input, select, textarea') as
        | HTMLInputElement
        | HTMLSelectElement
        | HTMLTextAreaElement
        | null;
      if (!field) throw new Error(`Field for label ${labelText} not found`);
      return field;
    };

    await waitFor(() =>
      within(newTxForm).getByRole('option', { name: 'Main' })
    );
    await user.selectOptions(getField(/account/i), '1');
    await user.selectOptions(getField(/^type/i), 'EXPENSE');
    const amountInput = getField(/amount/i) as HTMLInputElement;
    await user.clear(amountInput);
    await user.type(amountInput, '0');
    await user.type(getField(/description/i), 'Test');
    await user.click(within(newTxForm).getByRole('button', { name: /add transaction/i }));

    await waitFor(() => {
      expect(mockCreateTransaction).toHaveBeenCalledWith({
        account: 1,
        category: null,
        type: 'EXPENSE',
        amount: 0,
        date: expect.any(String),
        description: 'Test',
      });
      expect(screen.getByText(/amount must be greater than zero/i)).toBeInTheDocument();
    });
  });

  it('creates a valid transaction and does not show an error', async () => {
    mockCreateTransaction.mockResolvedValueOnce({ id: 99 });
    render(<TransactionsPageClient />);
    const user = userEvent.setup();

    await waitFor(() => expect(mockGetAccounts).toHaveBeenCalled());

    const newTxForm =
      screen.getByText(/new transaction/i).closest('section')?.querySelector('form');
    if (!newTxForm) {
      throw new Error('New transaction form not found');
    }
    const getField = (labelText: RegExp | string) => {
      const label = within(newTxForm).getByText(labelText, { selector: 'label' });
      const field = label.parentElement?.querySelector('input, select, textarea') as
        | HTMLInputElement
        | HTMLSelectElement
        | HTMLTextAreaElement
        | null;
      if (!field) throw new Error(`Field for label ${labelText} not found`);
      return field;
    };

    await waitFor(() =>
      within(newTxForm).getByRole('option', { name: 'Main' })
    );
    await user.selectOptions(getField(/account/i), '1');
    await user.selectOptions(getField(/category/i), '');
    await user.selectOptions(getField(/^type/i), 'INCOME');
    const amountInput = getField(/amount/i) as HTMLInputElement;
    await user.clear(amountInput);
    await user.type(amountInput, '50');
    await user.type(getField(/description/i), 'Bonus');
    await user.click(within(newTxForm).getByRole('button', { name: /add transaction/i }));

    await waitFor(() => {
      expect(mockCreateTransaction).toHaveBeenCalledWith({
        account: 1,
        category: null,
        type: 'INCOME',
        amount: 50,
        date: expect.any(String),
        description: 'Bonus',
      });
    });
    expect(screen.queryByText(/amount must be greater than zero/i)).not.toBeInTheDocument();
  });
});
