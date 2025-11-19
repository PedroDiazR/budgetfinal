from decimal import Decimal

from django.urls import reverse
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from core.models import Account, Category, Transaction, User


class AuthAPITests(APITestCase):
    def setUp(self) -> None:
        self.register_url = reverse("auth-register")
        self.login_url = reverse("auth-login")

    def test_register_and_login(self) -> None:
        email = "user@example.com"
        password = "testpassword123"

        # Register
        response = self.client.post(
            self.register_url,
            {
                "email": email,
                "password": password,
                "currency": "ARS",
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertIn("id", response.data)

        # Login
        response = self.client.post(
            self.login_url,
            {
                "email": email,
                "password": password,
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn("access", response.data)
        self.assertIn("refresh", response.data)


class BudgetAPITests(APITestCase):
    def setUp(self) -> None:
        self.register_url = reverse("auth-register")
        self.login_url = reverse("auth-login")
        self.me_url = reverse("me")
        self.reports_overview_url = reverse("reports-overview")

        self.email = "user@example.com"
        self.password = "testpassword123"

        # Register user
        self.client.post(
            self.register_url,
            {
                "email": self.email,
                "password": self.password,
                "currency": "ARS",
            },
            format="json",
        )

        # Login and store token
        login_response = self.client.post(
            self.login_url,
            {
                "email": self.email,
                "password": self.password,
            },
            format="json",
        )
        access = login_response.data["access"]
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {access}")

    def test_me_endpoint_returns_user(self) -> None:
        response = self.client.get(self.me_url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["email"], self.email)
        self.assertEqual(response.data["currency"], "ARS")

    def test_create_account_and_transactions_and_summary(self) -> None:
        # Create account
        account_list_url = reverse("account-list")
        response = self.client.post(
            account_list_url,
            {
                "name": "Checking",
                "type": "BANK",
                "initial_balance": "100.00",
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        account_id = response.data["id"]

        # Create category
        category_list_url = reverse("category-list")
        response = self.client.post(
            category_list_url,
            {
                "name": "Food",
                "color": "#FF0000",
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        category_id = response.data["id"]

        # Create income transaction
        tx_list_url = reverse("transaction-list")
        now = timezone.now()
        response = self.client.post(
            tx_list_url,
            {
                "account": account_id,
                "category": category_id,
                "type": "INCOME",
                "amount": "50.00",
                "date": now.isoformat(),
                "description": "Salary",
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)

        # Create expense transaction
        response = self.client.post(
            tx_list_url,
            {
                "account": account_id,
                "category": category_id,
                "type": "EXPENSE",
                "amount": "20.00",
                "date": now.isoformat(),
                "description": "Groceries",
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)

        # Check account summary
        account_summary_url = reverse("account-summary")
        response = self.client.get(account_summary_url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data), 1)
        summary = response.data[0]
        self.assertEqual(summary["id"], account_id)
        self.assertEqual(summary["name"], "Checking")

        current_balance = Decimal(summary["current_balance"])
        self.assertEqual(current_balance, Decimal("130.00"))  # 100 + 50 - 20

    def test_transactions_filtered_and_overview_report(self) -> None:
        user = User.objects.get(email=self.email)
        account = Account.objects.create(
            user=user,
            name="Wallet",
            type=Account.Type.CASH,
            initial_balance=Decimal("0.00"),
        )
        category = Category.objects.create(
            user=user,
            name="Food",
            color="#00FF00",
        )

        # Two transactions in the same month
        dt = timezone.now().replace(day=10, hour=12, minute=0, second=0, microsecond=0)
        Transaction.objects.create(
            account=account,
            category=category,
            type=Transaction.Type.INCOME,
            amount=Decimal("100.00"),
            date=dt,
        )
        Transaction.objects.create(
            account=account,
            category=category,
            type=Transaction.Type.EXPENSE,
            amount=Decimal("40.00"),
            date=dt,
        )

        # One transaction in a different month (should not count)
        other_dt = dt.replace(month=1 if dt.month != 1 else 2)
        Transaction.objects.create(
            account=account,
            category=category,
            type=Transaction.Type.EXPENSE,
            amount=Decimal("10.00"),
            date=other_dt,
        )

        year = dt.year
        month = dt.month

        # Overview report
        url = f"{self.reports_overview_url}?year={year}&month={month}"
        response = self.client.get(url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)

        total_incomes = Decimal(str(response.data["total_incomes"]))
        total_expenses = Decimal(str(response.data["total_expenses"]))
        net_balance = Decimal(str(response.data["net_balance"]))

        self.assertEqual(total_incomes, Decimal("100.00"))
        self.assertEqual(total_expenses, Decimal("40.00"))
        self.assertEqual(net_balance, Decimal("60.00"))

        per_category = response.data["per_category"]
        self.assertEqual(len(per_category), 1)
        cat_summary = per_category[0]
        self.assertEqual(cat_summary["category_id"], category.id)
        self.assertEqual(cat_summary["name"], "Food")
        self.assertEqual(Decimal(str(cat_summary["net_balance"])), Decimal("60.00"))
