from decimal import Decimal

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

    def test_signed_amount_income_is_positive(self) -> None:
        tx = Transaction.objects.create(
            account=self.account,
            category=self.category,
            type=Transaction.Type.INCOME,
            amount=Decimal("50.00"),
            date=timezone.now(),
        )
        self.assertEqual(tx.signed_amount, Decimal("50.00"))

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
