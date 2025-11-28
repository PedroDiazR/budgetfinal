import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import RegisterPage from './page';
import { ApiClientError } from '@/lib/apiClient';

const pushMock = jest.fn();
const replaceMock = jest.fn();
jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock, replace: replaceMock }),
}));

const registerMock = jest.fn();
jest.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({
    register: registerMock,
    isAuthenticated: false,
    loading: false,
  }),
}));

describe('RegisterPage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('blocks submit when passwords do not match', async () => {
    render(<RegisterPage />);
    const user = userEvent.setup();

    await user.type(screen.getByLabelText(/email/i), 'foo@example.com');
    await user.type(screen.getByLabelText(/^password$/i), 'pass1234');
    await user.type(screen.getByLabelText(/confirm password/i), 'different');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    expect(registerMock).not.toHaveBeenCalled();
    expect(await screen.findByText(/passwords do not match/i)).toBeInTheDocument();
  });

  it('shows backend error when register rejects with ApiClientError', async () => {
    registerMock.mockRejectedValueOnce(new ApiClientError('This email is already taken.', 400));
    render(<RegisterPage />);
    const user = userEvent.setup();

    await user.type(screen.getByLabelText(/email/i), 'dup@example.com');
    const currencyInput = screen.getByLabelText(/^currency/i);
    await user.clear(currencyInput);
    await user.type(currencyInput, 'USD');
    await user.type(screen.getByLabelText(/^password$/i), 'pass1234');
    await user.type(screen.getByLabelText(/confirm password/i), 'pass1234');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    await waitFor(() => {
      expect(registerMock).toHaveBeenCalledWith('dup@example.com', 'pass1234', 'USD');
      expect(screen.getByText(/this email is already taken/i)).toBeInTheDocument();
    });
    expect(pushMock).not.toHaveBeenCalled();
  });

  it('registers successfully and redirects to dashboard', async () => {
    registerMock.mockResolvedValueOnce({ id: 'u1' });
    render(<RegisterPage />);
    const user = userEvent.setup();

    await user.type(screen.getByLabelText(/email/i), 'new@example.com');
    const currencyInput = screen.getByLabelText(/^currency/i);
    await user.clear(currencyInput);
    await user.type(currencyInput, 'EUR');
    await user.type(screen.getByLabelText(/^password$/i), 'pass1234');
    await user.type(screen.getByLabelText(/confirm password/i), 'pass12345');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    await waitFor(() => {
      expect(registerMock).toHaveBeenCalledWith('new@example.com', 'pass1234', 'EUR');
      expect(pushMock).toHaveBeenCalledWith('/dashboard');
    });
    expect(screen.queryByText(/passwords do not match/i)).not.toBeInTheDocument();
  });
});
