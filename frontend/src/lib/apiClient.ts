// src/lib/apiClient.ts

// Resuelve la URL base de la API.
// 1) En el navegador: usa window.env.apiUrl (inyectado en layout.tsx, distinto en QA/PROD).
// 2) En servidor / fallback: usa las env vars, o localhost.
function resolveApiBaseUrl(): string {
  // Navegador: usamos window.env.apiUrl como en tu Angular viejo
  if (typeof window !== "undefined" && (window as any).env?.apiUrl) {
    return (window as any).env.apiUrl as string;
  }

  // Server-side / fallback
  return (
    process.env.NEXT_PUBLIC_API_BASE_URL ??
    process.env.API_URL ??
    "http://localhost:8000/api/v1"
  );
}

const API_BASE_URL = resolveApiBaseUrl();

const ACCESS_TOKEN_KEY = "bb_access_token";
const REFRESH_TOKEN_KEY = "bb_refresh_token";

export interface User {
  id: number;
  email: string;
  currency: string;
}

export class ApiClientError extends Error {
  status: number;
  data?: unknown;

  constructor(message: string, status: number, data?: unknown) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

export const isBrowser = () => typeof window !== "undefined";

const getStoredToken = (key: string): string | null => {
  if (!isBrowser()) return null;
  return window.localStorage.getItem(key);
};

const setStoredToken = (key: string, value: string) => {
  if (!isBrowser()) return;
  window.localStorage.setItem(key, value);
};

const removeStoredToken = (key: string) => {
  if (!isBrowser()) return;
  window.localStorage.removeItem(key);
};

export const getAccessToken = () => getStoredToken(ACCESS_TOKEN_KEY);
export const getRefreshToken = () => getStoredToken(REFRESH_TOKEN_KEY);

export const saveTokens = (access: string, refresh: string) => {
  setStoredToken(ACCESS_TOKEN_KEY, access);
  setStoredToken(REFRESH_TOKEN_KEY, refresh);
};

export const clearTokens = () => {
  removeStoredToken(ACCESS_TOKEN_KEY);
  removeStoredToken(REFRESH_TOKEN_KEY);
};

async function refreshAccessToken(): Promise<string | null> {
  const refresh = getRefreshToken();
  if (!refresh) return null;

  const res = await fetch(`${API_BASE_URL}/auth/refresh/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refresh }),
  });

  if (!res.ok) {
    clearTokens();
    return null;
  }

  const data = (await res.json()) as { access: string };
  saveTokens(data.access, refresh);
  return data.access;
}

type ApiFetchOptions = RequestInit & {
  auth?: boolean;
};

export async function apiFetch<T>(
  path: string,
  options: ApiFetchOptions = {}
): Promise<T> {
  const { auth = true, ...init } = options;

  const headers: HeadersInit = {
    "Content-Type": "application/json",
    ...(init.headers ?? {}),
  };

  let accessToken = auth ? getAccessToken() : null;

  if (auth && accessToken) {
    (headers as Record<string, string>).Authorization = `Bearer ${accessToken}`;
  }

  const doRequest = async (token?: string) => {
    const reqHeaders = { ...headers };
    if (auth && token) {
      (reqHeaders as Record<string, string>).Authorization = `Bearer ${token}`;
    }
    const res = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      headers: reqHeaders,
    });

    if (!res.ok) {
      const data = await res
        .json()
        .catch(() => ({ detail: "Unexpected error response" }));

      if (auth && res.status === 401) {
        throw new ApiClientError("Unauthorized", res.status, data);
      }

      const message =
        (data as any)?.detail ??
        (data as any)?.message ??
        `Request failed with status ${res.status}`;
      throw new ApiClientError(message, res.status, data);
    }

    if (res.status === 204) {
      return null as T;
    }

    return (await res.json()) as T;
  };

  try {
    return await doRequest(accessToken ?? undefined);
  } catch (err) {
    if (
      auth &&
      err instanceof ApiClientError &&
      err.status === 401 &&
      getRefreshToken()
    ) {
      const newAccess = await refreshAccessToken();
      if (!newAccess) {
        throw err;
      }
      return await doRequest(newAccess);
    }
    throw err;
  }
}

// --- Auth-specific helpers ---

export interface LoginResponse {
  access: string;
  refresh: string;
}

export interface RegisterPayload {
  email: string;
  password: string;
  currency: string;
}

export async function loginApi(
  email: string,
  password: string
): Promise<LoginResponse> {
  const res = await fetch(`${API_BASE_URL}/auth/login/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });

  if (!res.ok) {
    const data = await res
      .json()
      .catch(() => ({ detail: "Failed to login" }));
    const message =
      (data as any)?.detail ??
      (data as any)?.message ??
      `Login failed with status ${res.status}`;
    throw new ApiClientError(message, res.status, data);
  }

  const data = (await res.json()) as LoginResponse;
  return data;
}

export async function registerApi(payload: RegisterPayload): Promise<void> {
  const res = await fetch(`${API_BASE_URL}/auth/register/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const data = await res
      .json()
      .catch(() => ({ detail: "Failed to register" }));
    const message =
      (data as any)?.detail ??
      (data as any)?.message ??
      `Register failed with status ${res.status}`;
    throw new ApiClientError(message, res.status, data);
  }
}

export async function fetchCurrentUser(): Promise<User> {
  return apiFetch<User>("/me/", { auth: true, method: "GET" });
}

// --- Accounts ---

export type AccountType = "BANK" | "CASH";

export interface Account {
  id: number;
  name: string;
  type: AccountType;
  initial_balance: number | string;
  created_at: string;
}

export interface AccountSummary {
  id: number;
  name: string;
  type: AccountType;
  current_balance: number | string;
}

export interface AccountPayload {
  name: string;
  type: AccountType;
  initial_balance: number;
}

export async function getAccounts(): Promise<Account[]> {
  return apiFetch<Account[]>("/accounts/", { method: "GET" });
}

export async function getAccountSummaries(): Promise<AccountSummary[]> {
  return apiFetch<AccountSummary[]>("/accounts/summary/", { method: "GET" });
}

export async function createAccount(payload: AccountPayload): Promise<Account> {
  return apiFetch<Account>("/accounts/", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateAccount(
  id: number,
  payload: Partial<AccountPayload>
): Promise<Account> {
  return apiFetch<Account>(`/accounts/${id}/`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function deleteAccount(id: number): Promise<void> {
  await apiFetch<null>(`/accounts/${id}/`, { method: "DELETE" });
}

// --- Categories ---

export interface Category {
  id: number;
  name: string;
  color: string;
}

export interface CategoryPayload {
  name: string;
  color: string;
}

export async function getCategories(): Promise<Category[]> {
  return apiFetch<Category[]>("/categories/", { method: "GET" });
}

export async function createCategory(
  payload: CategoryPayload
): Promise<Category> {
  return apiFetch<Category>("/categories/", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateCategory(
  id: number,
  payload: Partial<CategoryPayload>
): Promise<Category> {
  return apiFetch<Category>(`/categories/${id}/`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function deleteCategory(id: number): Promise<void> {
  await apiFetch<null>(`/categories/${id}/`, { method: "DELETE" });
}

// --- Transactions ---

export type TransactionType = "INCOME" | "EXPENSE";

export interface Transaction {
  id: number;
  account: number;
  category: number | null;
  type: TransactionType;
  amount: number | string;
  date: string;
  description: string;
}

export interface TransactionFilters {
  start_date?: string;
  end_date?: string;
  account_id?: string;
  category_id?: string;
  type?: TransactionType;
}

export interface TransactionPayload {
  account: number;
  category?: number | null;
  type: TransactionType;
  amount: number;
  date: string;
  description?: string;
}

export async function getTransactions(
  filters: TransactionFilters = {}
): Promise<Transaction[]> {
  const params = new URLSearchParams();
  if (filters.start_date) params.set("start_date", filters.start_date);
  if (filters.end_date) params.set("end_date", filters.end_date);
  if (filters.account_id) params.set("account_id", filters.account_id);
  if (filters.category_id) params.set("category_id", filters.category_id);
  if (filters.type) params.set("type", filters.type);

  const query = params.toString();
  const path = query ? `/transactions/?${query}` : "/transactions/";

  return apiFetch<Transaction[]>(path, { method: "GET" });
}

export async function createTransaction(
  payload: TransactionPayload
): Promise<Transaction> {
  return apiFetch<Transaction>("/transactions/", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateTransaction(
  id: number,
  payload: Partial<TransactionPayload>
): Promise<Transaction> {
  return apiFetch<Transaction>(`/transactions/${id}/`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function deleteTransaction(id: number): Promise<void> {
  await apiFetch<null>(`/transactions/${id}/`, { method: "DELETE" });
}

// --- Reports ---

export interface OverviewCategoryBreakdown {
  category_id: number;
  name: string;
  color: string;
  total_incomes: number | string;
  total_expenses: number | string;
  net_balance: number | string;
}

export interface OverviewReport {
  year: number;
  month: number;
  total_incomes: number | string;
  total_expenses: number | string;
  net_balance: number | string;
  per_category: OverviewCategoryBreakdown[];
}

export async function getOverviewReport(
  year: number,
  month: number
): Promise<OverviewReport> {
  const monthStr = String(month).padStart(2, "0");
  return apiFetch<OverviewReport>(
    `/reports/overview/?year=${year}&month=${monthStr}`,
    { method: "GET" }
  );
}
