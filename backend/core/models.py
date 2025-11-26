from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime
from decimal import Decimal

from django.contrib.auth.models import AbstractUser, BaseUserManager
from django.core.validators import MinValueValidator
from django.db import models
from django.utils.translation import gettext_lazy as _


class UserManager(BaseUserManager):
    use_in_migrations = True

    def _create_user(self, email: str, password: str | None, **extra_fields) -> "User":
        if not email:
            raise ValueError("The email address must be set.")
        email = self.normalize_email(email)
        user: User = self.model(email=email, **extra_fields)
        if password:
            user.set_password(password)
        else:
            user.set_unusable_password()
        user.save(using=self._db)
        return user

    def create_user(self, email: str, password: str | None = None, **extra_fields) -> "User":
        extra_fields.setdefault("is_staff", False)
        extra_fields.setdefault("is_superuser", False)
        return self._create_user(email=email, password=password, **extra_fields)

    def create_superuser(self, email: str, password: str | None, **extra_fields) -> "User":
        extra_fields.setdefault("is_staff", True)
        extra_fields.setdefault("is_superuser", True)

        if extra_fields.get("is_staff") is not True:
            raise ValueError("Superuser must have is_staff=True.")
        if extra_fields.get("is_superuser") is not True:
            raise ValueError("Superuser must have is_superuser=True.")

        return self._create_user(email=email, password=password, **extra_fields)


class User(AbstractUser):
    CURRENCY_CHOICES = (
        ("ARS", "Argentine Peso"),
        ("USD", "US Dollar"),
        ("CAD", "Canadian Dollar"),
        ("AUD", "Australian Dollar"),
        ("EUR", "Euro"),
        ("CHF", "Swiss Franc"),
        ("GBP", "UK Pound"),
        ("JPY", "Japan Yen"),
        ("CNH", "Chinese Yuan"),
        ("INR", "Indian Rupee"),
    )

    username = None  # we use email instead
    email = models.EmailField(_("email address"), unique=True)
    currency = models.CharField(max_length=8, choices=CURRENCY_CHOICES, default="ARS")

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS: list[str] = []

    objects = UserManager()

    def __str__(self) -> str:
        return self.email

    @property
    def total_balance(self) -> Decimal:
        total = Decimal("0")
        for account in self.accounts.all():
            balance = account.initial_balance + sum(
                tx.signed_amount for tx in account.transactions.all()
            )
            total += balance
        return total


class Account(models.Model):
    class Type(models.TextChoices):
        BANK = "BANK", "Bank"
        CASH = "CASH", "Cash"

    user = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name="accounts",
    )
    name = models.CharField(max_length=255)
    type = models.CharField(max_length=10, choices=Type.choices)
    initial_balance = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        validators=[MinValueValidator(Decimal("0"))],
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["user", "name"],
                name="unique_account_name_per_user",
            )
        ]

    def __str__(self) -> str:
        return f"{self.name} ({self.user.email})"


class Category(models.Model):
    user = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name="categories",
    )
    name = models.CharField(max_length=255)
    color = models.CharField(max_length=7)  # e.g. #RRGGBB
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self) -> str:
        return f"{self.name} ({self.user.email})"


class Transaction(models.Model):
    class Type(models.TextChoices):
        INCOME = "INCOME", "Income"
        EXPENSE = "EXPENSE", "Expense"

    account = models.ForeignKey(
        Account,
        on_delete=models.CASCADE,
        related_name="transactions",
    )
    category = models.ForeignKey(
        Category,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="transactions",
    )
    type = models.CharField(max_length=10, choices=Type.choices)
    amount = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        validators=[MinValueValidator(Decimal("0.01"))],
    )
    date = models.DateTimeField()
    description = models.CharField(max_length=1024, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    @property
    def signed_amount(self) -> Decimal:
        if self.type == self.Type.INCOME:
            return self.amount
        if self.type == self.Type.EXPENSE:
            return -self.amount
        return Decimal("0")

    def __str__(self) -> str:
        return f"{self.type} {self.amount} on {self.date} ({self.account.name})"
