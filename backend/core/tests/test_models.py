from decimal import Decimal

from django.core.exceptions import ValidationError
from django.db import IntegrityError
from django.test import TestCase
from django.utils import timezone

from core.models import Account, Category, Transaction, User


class TransactionModelTests(TestCase):
    def setUp(self) -> None:
        self.user = User.objects.create_user(
            email="user@example.com",
            password="testpassword123",
        )
        self.account = Account.objects.create(
            user=self.user,
            name="Wallet",
            type=Account.Type.CASH,
            initial_balance=Decimal("100.00"),
        )
        self.category = Category.objects.create(
            user=self.user,
            name="Food",
            color="#FF0000",
        )

    # Test: una transacción de tipo INCOME debe tener signed_amount positivo
    def test_signed_amount_income_is_positive(self) -> None:
        tx = Transaction.objects.create(
            account=self.account,
            category=self.category,
            type=Transaction.Type.INCOME,
            amount=Decimal("50.00"),
            date=timezone.now(),
        )
        self.assertEqual(tx.signed_amount, Decimal("50.00"))

    # Test: una transacción de tipo EXPENSE debe tener signed_amount negativo
    def test_signed_amount_expense_is_negative(self) -> None:
        tx = Transaction.objects.create(
            account=self.account,
            category=self.category,
            type=Transaction.Type.EXPENSE,
            amount=Decimal("20.00"),
            date=timezone.now(),
        )
        self.assertEqual(tx.signed_amount, Decimal("-20.00"))


class AccountModelTests(TestCase):
    def setUp(self) -> None:
        self.user = User.objects.create_user(
            email="user@example.com",
            password="testpassword123",
        )

    # Test: un mismo usuario no puede tener dos cuentas con el mismo nombre
    def test_unique_account_name_per_user(self) -> None:
        Account.objects.create(
            user=self.user,
            name="Checking",
            type=Account.Type.BANK,
            initial_balance=Decimal("0.00"),
        )

        with self.assertRaises(IntegrityError):
            Account.objects.create(
                user=self.user,
                name="Checking",
                type=Account.Type.BANK,
                initial_balance=Decimal("0.00"),
            )

    # Test: usuarios distintos sí pueden tener cuentas con el mismo nombre
    def test_same_account_name_for_different_users_allowed(self) -> None:
        other_user = User.objects.create_user(
            email="other@example.com",
            password="testpassword123",
        )

        Account.objects.create(
            user=self.user,
            name="Checking",
            type=Account.Type.BANK,
            initial_balance=Decimal("0.00"),
        )
        Account.objects.create(
            user=other_user,
            name="Checking",
            type=Account.Type.BANK,
            initial_balance=Decimal("0.00"),
        )

        self.assertEqual(Account.objects.count(), 2)


class UserModelTests(TestCase):
    # Test: la currency del usuario debe ser una opción válida (no acepta valores inventados)
    def test_user_currency_must_be_valid_choice(self) -> None:
        user = User(
            email="invalidcurrency@example.com",
            currency="FAKE",
        )
        user.set_password("testpassword123")

        with self.assertRaises(ValidationError):
            user.full_clean()

    # Test: el email del usuario debe ser único en el sistema
    def test_user_email_must_be_unique(self) -> None:
        User.objects.create_user(
            email="dup@example.com",
            password="testpassword123",
        )

        with self.assertRaises(IntegrityError):
            User.objects.create_user(
                email="dup@example.com",
                password="otherpass123",
            )


class UserTotalBalanceTests(TestCase):
    def setUp(self) -> None:
        self.user = User.objects.create_user(
            email="user@example.com",
            password="testpassword123",
        )

        self.account1 = Account.objects.create(
            user=self.user,
            name="Main",
            type=Account.Type.BANK,
            initial_balance=Decimal("100.00"),
        )

        self.account2 = Account.objects.create(
            user=self.user,
            name="Savings",
            type=Account.Type.BANK,
            initial_balance=Decimal("200.00"),
        )

    # Test: el patrimonio total del usuario es la suma de los saldos de todas sus cuentas
    def test_user_total_balance_is_sum_of_all_account_balances(self) -> None:
        Transaction.objects.create(
            account=self.account1,
            category=None,
            type=Transaction.Type.INCOME,
            amount=Decimal("50.00"),
            date=timezone.now(),
            description="Bonus",
        )

        Transaction.objects.create(
            account=self.account2,
            category=None,
            type=Transaction.Type.EXPENSE,
            amount=Decimal("20.00"),
            date=timezone.now(),
            description="ATM fee",
        )

        self.assertEqual(self.user.total_balance, Decimal("330.00"))
