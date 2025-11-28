# BudgetBuddy – Test Cases

Este documento describe los **test cases** implementados para el proyecto **BudgetBuddy**, organizados en:

- Tests unitarios de **backend** (Django).
- Tests unitarios de **frontend** (React/Next).
- Tests de **integración / E2E** (Cypress) contra el entorno de **QA**.

---

## 1. Backend – Unit Tests (Django)

Archivo principal: `backend/core/tests/test_models.py`

### 1.1. `TransactionModelTests`

#### TC-BE-01 – `test_signed_amount_income_is_positive`

- **Ubicación**: `TransactionModelTests.test_signed_amount_income_is_positive`
- **Capa**: Modelo `Transaction`
- **Objetivo**  
  Verificar que una transacción de tipo **INCOME** tenga `signed_amount` **positivo**, ya que representa dinero que entra.

- **Precondiciones / Setup**
  - Usuario `self.user` creado.
  - Cuenta `self.account` (tipo `CASH`, `initial_balance=100`).
  - Categoría `self.category` (“Food”).
  - Transacción:
    - `type = "INCOME"`
    - `amount = Decimal("50.00")`
    - asociada a `self.account` y `self.category`.

- **Pasos**
  1. Crear la transacción de ingreso.
  2. Consultar `tx.signed_amount`.

- **Resultado esperado**
  - `signed_amount == Decimal("50.00")`.

- **Riesgo si falla**
  - Los cálculos de balances y reportes podrían tratar ingresos como valores neutros o negativos, rompiendo la lógica financiera.

---

#### TC-BE-02 – `test_signed_amount_expense_is_negative`

- **Ubicación**: `TransactionModelTests.test_signed_amount_expense_is_negative`
- **Capa**: Modelo `Transaction`
- **Objetivo**  
  Verificar que una transacción de tipo **EXPENSE** tenga `signed_amount` **negativo**, ya que representa dinero que sale.

- **Precondiciones / Setup**
  - Mismo usuario / cuenta / categoría que el test anterior.
  - Transacción:
    - `type = "EXPENSE"`
    - `amount = Decimal("20.00")`.

- **Pasos**
  1. Crear la transacción de gasto.
  2. Consultar `tx.signed_amount`.

- **Resultado esperado**
  - `signed_amount == Decimal("-20.00")`.

- **Riesgo si falla**
  - Los gastos podrían sumarse como si fueran ingresos, inflando el balance de forma incorrecta.

---

### 1.2. `AccountModelTests`

#### TC-BE-03 – `test_unique_account_name_per_user`

- **Ubicación**: `AccountModelTests.test_unique_account_name_per_user`
- **Capa**: Modelo `Account`
- **Objetivo**  
  Asegurar que **un usuario no pueda tener dos cuentas con el mismo nombre** (unicidad por usuario).

- **Precondiciones / Setup**
  - Usuario `user`.
  - Cuenta:
    - `name = "Checking"`
    - `owner = user`.

- **Pasos**
  1. Crear la primera cuenta `"Checking"` para `user`.
  2. Intentar crear otra `Account` con el mismo `name="Checking"` y el mismo `owner=user`.

- **Resultado esperado**
  - Se lanza `IntegrityError` al intentar guardar la segunda cuenta.

- **Riesgo si falla**
  - El usuario podría tener múltiples cuentas con el mismo nombre, generando confusión en la UI y ambigüedad en reportes.

---

#### TC-BE-04 – `test_same_account_name_for_different_users_allowed`

- **Ubicación**: `AccountModelTests.test_same_account_name_for_different_users_allowed`
- **Capa**: Modelo `Account`
- **Objetivo**  
  Verificar que **usuarios diferentes** sí puedan tener cuentas con el **mismo nombre** (por ejemplo, todos con “Checking”).

- **Precondiciones / Setup**
  - Usuario `self.user`.
  - Usuario `other_user`.
  - Una cuenta `"Checking"` para `self.user`.
  - Una cuenta `"Checking"` para `other_user`.

- **Pasos**
  1. Crear ambas cuentas.
  2. Consultar `Account.objects.count()`.

- **Resultado esperado**
  - El contador de cuentas retorna **2** (ambas cuentas creadas).

- **Riesgo si falla**
  - La restricción de unicidad estaría aplicada globalmente (para todos los usuarios) y no por usuario, haciendo imposible usar nombres comunes.

---

### 1.3. `UserModelTests`

#### TC-BE-05 – `test_user_currency_must_be_valid_choice`

- **Ubicación**: `UserModelTests.test_user_currency_must_be_valid_choice`
- **Capa**: Modelo `User`
- **Objetivo**  
  Garantizar que el campo `currency` solo acepte valores válidos (definidos en `choices`), rechazando valores inválidos como `"FAKE"`.

- **Precondiciones / Setup**
  - Instancia de `User` en memoria:
    - `email = "invalidcurrency@example.com"`
    - `currency = "FAKE"`.

- **Pasos**
  1. Asignar password.
  2. Ejecutar `user.full_clean()`.

- **Resultado esperado**
  - Se lanza `ValidationError`.

- **Riesgo si falla**
  - Usuarios podrían guardarse con una moneda no soportada, rompiendo formatos de dinero, reportes y lógica de conversión.

---

#### TC-BE-06 – `test_user_email_must_be_unique`

- **Ubicación**: `UserModelTests.test_user_email_must_be_unique`
- **Capa**: Modelo `User`
- **Objetivo**  
  Verificar que el email del usuario sea **único**.

- **Precondiciones / Setup**
  - Usuario con `email = "dup@example.com"` guardado en DB.

- **Pasos**
  1. Crear segundo `User` con el mismo `email="dup@example.com"`.
  2. Intentar guardar.

- **Resultado esperado**
  - Se lanza `IntegrityError`.

- **Riesgo si falla**
  - Se podría autenticar más de un usuario con el mismo email, rompiendo login, recuperación de contraseña y lógica de seguridad.

---

### 1.4. `UserTotalBalanceTests`

#### TC-BE-07 – `test_user_total_balance_is_sum_of_all_account_balances`

- **Ubicación**: `UserTotalBalanceTests.test_user_total_balance_is_sum_of_all_account_balances`
- **Capa**: Modelo `User` (propiedad calculada)
- **Objetivo**  
  Verificar que `user.total_balance` sea la suma de los saldos de **todas sus cuentas**, considerando transacciones.

- **Precondiciones / Setup**
  - Usuario `self.user`.
  - Cuentas:
    - `Main` con `initial_balance = 100`.
    - `Savings` con `initial_balance = 200`.
  - Transacciones:
    - `INCOME` de 50 en `Main`.
    - `EXPENSE` de 20 en `Savings`.

  - Cálculo esperado:
    - Main: 100 + 50 = 150  
    - Savings: 200 − 20 = 180  
    - Total = 150 + 180 = **330**

- **Pasos**
  1. Crear las cuentas y las transacciones.
  2. Consultar `self.user.total_balance`.

- **Resultado esperado**
  - `total_balance == Decimal("330.00")`.

- **Riesgo si falla**
  - La métrica clave de patrimonio del usuario estaría mal, afectando dashboards, decisiones y reportes.

---

## 2. Frontend – Unit Tests (React/Next)

Archivos:

- `frontend/src/app/register/page.test.tsx`
- `frontend/src/app/accounts/page.test.tsx`
- `frontend/src/app/transactions/page.test.tsx`

Todos usan **React Testing Library + Jest**, con mocks de `apiClient`, `useAuth` y `useRouter`.

---

### 2.1. Register Page – `register/page.test.tsx`

#### TC-FE-01 – `blocks submit when passwords do not match`

- **Ubicación**: `RegisterPage blocks submit when passwords do not match`
- **Capa**: Componente `RegisterPage`
- **Objetivo**  
  Asegurar que si `password` y `confirm password` **no coinciden**, el formulario:
  - No llame al método `register`.
  - Muestre un mensaje de error en la UI.

- **Precondiciones / Setup**
  - `useAuth` mockeado para exponer `registerMock`.
  - `useRouter` mockeado (`pushMock`).

- **Pasos**
  1. Renderizar `<RegisterPage />`.
  2. Escribir un email válido.
  3. Escribir `password = "pass1234"`.
  4. Escribir `confirm_password = "different"`.
  5. Click en botón `Create account`.

- **Resultado esperado**
  - `registerMock` **no** es llamado.
  - Se renderiza el mensaje `"passwords do not match"`.

- **Riesgo si falla**
  - La app haría requests innecesarios al backend con datos inválidos y la validación de frontend no estaría haciendo su trabajo.

---

#### TC-FE-02 – `shows backend error when register rejects with ApiClientError`

- **Ubicación**: `RegisterPage shows backend error when register rejects with ApiClientError`
- **Capa**: `RegisterPage`
- **Objetivo**  
  Mostrar correctamente errores provenientes del backend durante el registro (ej. email duplicado).

- **Precondiciones / Setup**
  - `registerMock` configurado para lanzar:
    - `new ApiClientError('This email is already taken.', 400)`.

- **Pasos**
  1. Renderizar `RegisterPage`.
  2. Completar email, currency y passwords coincidentes.
  3. Click en `Create account`.

- **Resultado esperado**
  - `registerMock` se llama con `(email, password, currency)` correctos.
  - Aparece el mensaje `"This email is already taken."`.
  - `pushMock` **no** es llamado (no hay redirección a `/dashboard`).

- **Riesgo si falla**
  - El usuario no vería el motivo del fallo (ej. email ya utilizado) y pensaría que la app “no hace nada”.

---

#### TC-FE-03 – `registers successfully and redirects to dashboard`

- **Ubicación**: `RegisterPage registers successfully and redirects to dashboard`
- **Capa**: `RegisterPage`
- **Objetivo**  
  Verificar el flujo feliz: cuando el registro es exitoso, la página redirige a `/dashboard` sin mostrar errores.

- **Precondiciones / Setup**
  - `registerMock` resuelve exitosamente, por ejemplo `{ id: 'u1' }`.

- **Pasos**
  1. Renderizar `RegisterPage`.
  2. Completar formulario de registro con datos válidos.
  3. Click en `Create account`.

- **Resultado esperado**
  - `registerMock` llamado con parámetros correctos.
  - `pushMock('/dashboard')` es invocado.
  - No se muestra `passwords do not match` ni mensajes de error.

- **Riesgo si falla**
  - El usuario se registraría pero no sería redirigido, quedando atrapado o confundido en la misma pantalla.

---

### 2.2. Accounts Page – `accounts/page.test.tsx`

#### TC-FE-04 – `shows backend error when createAccount rejects (e.g. duplicate name)`

- **Ubicación**: `AccountsPage shows backend error when createAccount rejects (e.g. duplicate name)`
- **Capa**: `AccountsPage`
- **Objetivo**  
  Mostrar el mensaje de error cuando el backend rechaza la creación de una cuenta (por ejemplo, nombre duplicado).

- **Precondiciones / Setup**
  - `getAccounts` y `getAccountSummaries` → listas vacías.
  - `createAccount` lanza:
    - `new ApiClientError('Account name already exists.', 400)`.

- **Pasos**
  1. Renderizar `AccountsPage` y esperar la carga inicial.
  2. Completar el formulario con:
     - `name = "Checking"`.
     - `type = "BANK"`.
     - `initial_balance = 0`.
  3. Click en `Create account`.

- **Resultado esperado**
  - `mockCreateAccount` es llamado con:
    - `{ name: 'Checking', type: 'BANK', initial_balance: 0 }`.
  - Aparece el mensaje `"account name already exists"`.

- **Riesgo si falla**
  - El usuario intentaría crear la cuenta, el backend rechazaría, pero la UI no mostraría el motivo.

---

#### TC-FE-05 – `creates an account successfully and does not show an error`

- **Ubicación**: `AccountsPage creates an account successfully and does not show an error`
- **Capa**: `AccountsPage`
- **Objetivo**  
  Verificar que el flujo feliz de creación de cuenta:
  - Llame correctamente a `createAccount`.
  - No muestre mensajes de error.

- **Precondiciones / Setup**
  - `createAccount` resolviendo `{ id: 1 }`.

- **Pasos**
  1. Renderizar `AccountsPage`.
  2. Completar el formulario con:
     - `name = "Savings"`.
     - `type = "BANK"`.
     - `initial_balance = 100`.
  3. Click en `Create account`.

- **Resultado esperado**
  - `mockCreateAccount` es llamado con:
    - `{ name: 'Savings', type: 'BANK', initial_balance: 100 }`.
  - No se muestra `"account name already exists"`.

- **Riesgo si falla**
  - El usuario podría ver errores fantasma o la lógica de creación no estaría enviando los datos correctos.

---

### 2.3. Transactions Page – `transactions/page.test.tsx`

#### TC-FE-06 – `shows backend error when createTransaction rejects (e.g. invalid amount)`

- **Ubicación**: `TransactionsPageClient shows backend error when createTransaction rejects (e.g. invalid amount)`
- **Capa**: `TransactionsPageClient`
- **Objetivo**  
  Mostrar correctamente el error cuando el backend rechaza una transacción (por ejemplo, monto debe ser mayor a cero).

- **Precondiciones / Setup**
  - `getAccounts` → una cuenta `"Main"` (id 1).
  - `getCategories` → categoría `"Food"` (id 1).
  - `getTransactions` → lista vacía.
  - `createTransaction` lanza:
    - `new ApiClientError('Amount must be greater than zero.', 400)`.

- **Pasos**
  1. Renderizar `TransactionsPageClient` y esperar la carga de cuentas.
  2. En el formulario “New transaction”:
     - Seleccionar `account = Main (id 1)`.
     - Tipo `EXPENSE`.
     - `amount = 0`.
     - `description = "Test"`.
  3. Click en `Add transaction`.

- **Resultado esperado**
  - `mockCreateTransaction` es llamado con:
    - `{ account: 1, category: null, type: 'EXPENSE', amount: 0, date: <string>, description: 'Test' }`.
  - Aparece el texto `"amount must be greater than zero"`.

- **Riesgo si falla**
  - El usuario podría intentar guardar transacciones inválidas sin entender por qué no se crean.

---

#### TC-FE-07 – `creates a valid transaction and does not show an error`

- **Ubicación**: `TransactionsPageClient creates a valid transaction and does not show an error`
- **Capa**: `TransactionsPageClient`
- **Objetivo**  
  Validar el flujo feliz de creación de una transacción válida.

- **Precondiciones / Setup**
  - `createTransaction` devuelve `{ id: 99 }`.

- **Pasos**
  1. Renderizar `TransactionsPageClient`.
  2. En el formulario:
     - `account = Main (id 1)`.
     - `category` vacía (sin seleccionar → `null`).
     - Tipo `INCOME`.
     - `amount = 50`.
     - `description = "Bonus"`.
  3. Click en `Add transaction`.

- **Resultado esperado**
  - `mockCreateTransaction` es llamado con:
    - `{ account: 1, category: null, type: 'INCOME', amount: 50, date: <string>, description: 'Bonus' }`.
  - No se muestra `"amount must be greater than zero"`.

- **Riesgo si falla**
  - Podrías estar construyendo mal el payload hacia el backend (tipos, amount, category null, etc.) o mostrando errores cuando todo está bien.

---

## 3. Tests de Integración / E2E – Cypress (QA)

Archivos:

- `frontend/cypress/e2e/auth.cy.ts`
- `frontend/cypress/e2e/account.cy.ts`
- `frontend/cypress/e2e/transactions.cy.ts`

Todos los tests usan el `baseUrl` del entorno QA:

- `https://budgetbuddy-front-qa.azurewebsites.net`

y trabajan contra el backend de QA desplegado.

---

### 3.1. Autenticación – `auth.cy.ts`

#### TC-E2E-01 – `register: mismatched passwords shows validation and no request`

- **Objetivo**  
  Validar la **lógica de validación en frontend** de la pantalla de registro, sin hit al backend.

- **Precondiciones**
  - Frontend QA accesible en `/register`.

- **Pasos (alta nivel)**
  1. `cy.visit('/register')`.
  2. Completar email y currency.
  3. Password y confirm password distintos.
  4. Click en “Create account”.

- **Resultados esperados**
  - Aparece mensaje tipo `"passwords do not match"`.
  - No se envía request al backend (normalmente se valida por ausencia de network call o por mensaje en la UI).

---

#### TC-E2E-02 – `register: duplicate email shows backend error`

- **Objetivo**  
  Verificar que la app maneje el error de email duplicado devuelto por el backend.

- **Precondiciones**
  - Existe un usuario registrado con cierto email **o** se registra primero y luego se reintenta con el mismo email.

- **Pasos (idea)**
  1. Registrar un usuario con email X (si no existe).
  2. Volver a `/register`.
  3. Enviar formulario con el mismo email X.

- **Resultados esperados**
  - El servidor responde 400 (ej. `{"detail": "This email is already taken."}`).
  - La UI muestra ese mensaje, por ejemplo `"This email is already taken."`.
  - No redirige al dashboard.

---

#### TC-E2E-03 – `register: success redirects to dashboard`

- **Objetivo**  
  Validar el flujo feliz de registro end-to-end.

- **Precondiciones**
  - Frontend QA levantado.
  - Email usado en el test no exista previamente (se usa algo aleatorio / timestamp).

- **Pasos**
  1. `cy.visit('/register')`.
  2. Completar email único, currency y passwords coincidentes.
  3. Click en “Create account”.

- **Resultados esperados**
  - Backend retorna 201/200 OK.
  - Navegación a `/dashboard` (`cy.url().should('include', '/dashboard')`).
  - En el dashboard se ve el saludo con el email o info de usuario.

---

#### TC-E2E-04 – `login: valid credentials go to dashboard`

- **Objetivo**  
  Validar login end-to-end con un usuario ya creado.

- **Precondiciones**
  - Usuario existente en QA con email/password conocidos (creado en test, seed o previamente).

- **Pasos**
  1. `cy.visit('/login')`.
  2. Ingresar email y password correctos.
  3. Click en botón de login.

- **Resultados esperados**
  - Backend responde 200 con tokens.
  - La app guarda tokens en `localStorage`.
  - Redirección a `/dashboard`.

---

### 3.2. Cuentas – `account.cy.ts`

#### Helper: `registerAndLogin()`
- Flujo que:
  - Va a `/register`.
  - Crea un usuario nuevo con email único.
  - Valida que la URL incluya `/dashboard`.

Se reutiliza en varios tests.

---

#### TC-E2E-05 – `creates a new account and shows it in list`

- **Objetivo**  
  Verificar que desde la UI se pueda crear una cuenta y que aparezca en la lista de cuentas.

- **Precondiciones**
  - Usuario recién creado y logueado (vía `registerAndLogin()`).

- **Pasos**
  1. `cy.visit('/accounts')`.
  2. Completar el formulario de nueva cuenta:
     - `name = "Main"`.
     - `type = "BANK"`.
     - `initial_balance = 100`.
  3. Click “Create account”.
  4. Buscar en la tabla/lista una fila que contenga `"Main"`.

- **Resultados esperados**
  - La nueva cuenta aparece en la tabla con nombre `"Main"`.
  - El saldo inicial mostrado coincide con el cargado.

---

#### TC-E2E-06 – `duplicate account name shows backend error`

- **Objetivo**  
  Validar que el backend y la UI manejen el caso de nombres de cuenta duplicados **para el mismo usuario**.

- **Precondiciones**
  - Usuario logueado vía `registerAndLogin()`.
  - Existe ya una cuenta `"Main"` (por el test anterior o dentro de este mismo).

- **Pasos**
  1. Crear (si no existe) una cuenta `"Main"`.
  2. Intentar crear de nuevo una cuenta `"Main"` con el mismo owner.
  3. Enviar el formulario.

- **Resultados esperados**
  - El backend responde con 400 / error de unicidad.
  - La UI muestra el mensaje devuelto, por ejemplo `"Account name already exists."`.
  - La cuenta duplicada no se agrega a la lista.

---

### 3.3. Transacciones & Dashboard – `transactions.cy.ts`

Aquí se valida de punta a punta:

- Registro de usuario.
- Creación de cuenta.
- Creación de transacciones.
- Actualización de balance de cuenta.
- Totales del dashboard.

#### Helper: `setupUserAndAccount()`
- Llama a:
  - `register()` → crea usuario y espera `/dashboard`.
  - `createAccount('Main', 'BANK', 100)` → crea cuenta principal.

#### Helper: `createTransaction(type, amount, description)`
- Va a `/transactions`.
- Selecciona cuenta `"Main"`.
- Deja categoría vacía (uncategorized).
- Setea tipo, monto y descripción.
- Envía el formulario.

---

#### TC-E2E-07 – `creates income and expense, balance and dashboard reflect totals`

- **Objetivo**  
  Verificar que:
  - Se puedan crear **una transacción de ingreso** y **una de gasto**.
  - El **balance de la cuenta** se actualice correctamente.
  - El **dashboard (/dashboard)** muestre los totales esperados (incomes, expenses, net).

- **Precondiciones**
  - No hay datos previos relevantes (se limpia cookies/localStorage antes).

- **Pasos**
  1. `setupUserAndAccount()`:
     - Registra usuario y llega a `/dashboard`.
     - Crea cuenta `"Main"` con saldo inicial **100**.
  2. Crear transacción de **INCOME**:
     - `createTransaction('INCOME', 50, 'Bonus')`.
  3. Crear transacción de **EXPENSE**:
     - `createTransaction('EXPENSE', 20, 'Fee')`.
  4. Ir a `/accounts`:
     - Buscar fila de `"Main"`.
     - Verificar que el balance mostrado sea **130**:
       - 100 + 50 − 20 = 130.
  5. Ir a `/dashboard`:
     - `data-testid=dashboard-total-incomes` debe contener `50`.
     - `data-testid=dashboard-total-expenses` debe contener `20`.
     - `data-testid=dashboard-net-balance` debe contener `30`.

- **Resultados esperados**
  - La tabla de cuentas muestra `130` como balance de `"Main"`.
  - El dashboard muestra:
    - Total incomes = 50
    - Total expenses = 20
    - Net balance = 30

- **Riesgo si falla**
  - Indica bugs en:
    - Cálculo de balances por cuenta.
    - Cálculo de totales mensuales.
    - Integración front–back para reportes.

---

## 4. Resumen por cantidad de tests

- **Backend – Unit tests (Django)**: 7
  - 2 sobre `Transaction` (`signed_amount`).
  - 2 sobre `Account` (unicidad de nombre por usuario).
  - 2 sobre `User` (currency válida, email único).
  - 1 sobre `User` (`total_balance`).

- **Frontend – Unit tests (React/Next)**: 7
  - 3 en `RegisterPage` (validación passwords, error del backend, flujo feliz).
  - 2 en `AccountsPage` (error nombre duplicado, flujo feliz).
  - 2 en `TransactionsPageClient` (error amount inválido, flujo feliz).

- **Integración / E2E – Cypress (QA)**: al menos 7 casos claros
  - 4 para auth (registro y login).
  - 2 para cuentas (creación y error duplicado).
  - 1 para transacciones + dashboard (flujo completo).

Este documento puede guardarse como `TEST_CASES.md` en el root del repo o en una carpeta como `docs/` para adjuntarlo al TP final.
