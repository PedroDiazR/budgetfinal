from __future__ import annotations

from datetime import date
from decimal import Decimal
from typing import Any

from django.db.models import Case, DecimalField, F, Q, Sum, When
from django.utils import timezone
from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.generics import CreateAPIView, RetrieveUpdateAPIView
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from rest_framework_simplejwt.views import TokenObtainPairView

from .models import Account, Category, Transaction, User
from .serializers import (
    AccountSerializer,
    CategorySerializer,
    TransactionSerializer,
    UserSerializer,
)


class EmailTokenObtainPairSerializer(TokenObtainPairSerializer):
    # Tell SimpleJWT to use the User's EMAIL_FIELD for authentication
    username_field = User.EMAIL_FIELD


class EmailTokenObtainPairView(TokenObtainPairView):
    serializer_class = EmailTokenObtainPairSerializer
    permission_classes = [permissions.AllowAny]


class RegisterView(CreateAPIView):
    serializer_class = UserSerializer
    permission_classes = [permissions.AllowAny]


class MeView(RetrieveUpdateAPIView):
    serializer_class = UserSerializer

    def get_object(self) -> User:
        return self.request.user


class AccountViewSet(viewsets.ModelViewSet):
    serializer_class = AccountSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return Account.objects.filter(user=self.request.user).order_by("id")

    def perform_create(self, serializer: AccountSerializer) -> None:
        serializer.save(user=self.request.user)

    @action(detail=False, methods=["get"])
    def summary(self, request, *args: Any, **kwargs: Any) -> Response:
        queryset = self.get_queryset().annotate(
            transactions_total=Sum(
                Case(
                    When(
                        transactions__type=Transaction.Type.INCOME,
                        then=F("transactions__amount"),
                    ),
                    When(
                        transactions__type=Transaction.Type.EXPENSE,
                        then=-F("transactions__amount"),
                    ),
                    default=0,
                    output_field=DecimalField(max_digits=12, decimal_places=2),
                )
            )
        )

        data = []
        for account in queryset:
            transactions_total = account.transactions_total or Decimal("0")
            current_balance = account.initial_balance + transactions_total
            data.append(
                {
                    "id": account.id,
                    "name": account.name,
                    "type": account.type,
                    "initial_balance": account.initial_balance,
                    "current_balance": current_balance,
                }
            )

        return Response(data)


class CategoryViewSet(viewsets.ModelViewSet):
    serializer_class = CategorySerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return Category.objects.filter(user=self.request.user).order_by("id")

    def perform_create(self, serializer: CategorySerializer) -> None:
        serializer.save(user=self.request.user)


class TransactionViewSet(viewsets.ModelViewSet):
    serializer_class = TransactionSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        qs = (
            Transaction.objects.filter(account__user=self.request.user)
            .select_related("account", "category")
            .order_by("-date", "-id")
        )

        params = self.request.query_params

        start_date_str = params.get("start_date")
        end_date_str = params.get("end_date")
        account_id = params.get("account_id")
        category_id = params.get("category_id")
        tx_type = params.get("type")

        if start_date_str:
            try:
                start = date.fromisoformat(start_date_str)
                qs = qs.filter(date__date__gte=start)
            except ValueError:
                pass

        if end_date_str:
            try:
                end = date.fromisoformat(end_date_str)
                qs = qs.filter(date__date__lte=end)
            except ValueError:
                pass

        if account_id:
            qs = qs.filter(account_id=account_id)

        if category_id:
            qs = qs.filter(category_id=category_id)

        if tx_type in {Transaction.Type.INCOME, Transaction.Type.EXPENSE}:
            qs = qs.filter(type=tx_type)

        return qs

    def perform_create(self, serializer: TransactionSerializer) -> None:
        serializer.save()


class ReportsOverviewView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, *args: Any, **kwargs: Any) -> Response:
        year_str = request.query_params.get("year")
        month_str = request.query_params.get("month")

        if not year_str or not month_str:
            return Response(
                {"detail": "year and month query parameters are required."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            year = int(year_str)
            month = int(month_str)
        except ValueError:
            return Response(
                {"detail": "year and month must be integers."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        qs = Transaction.objects.filter(
            account__user=request.user,
            date__year=year,
            date__month=month,
        )

        aggregates = qs.aggregate(
            total_incomes=Sum(
                "amount",
                filter=Q(type=Transaction.Type.INCOME),
                default=Decimal("0"),
            ),
            total_expenses=Sum(
                "amount",
                filter=Q(type=Transaction.Type.EXPENSE),
                default=Decimal("0"),
            ),
        )

        total_incomes: Decimal = aggregates.get("total_incomes") or Decimal("0")
        total_expenses: Decimal = aggregates.get("total_expenses") or Decimal("0")
        net_balance: Decimal = total_incomes - total_expenses

        per_category_qs = (
            qs.filter(category__isnull=False)
            .values("category_id", "category__name", "category__color")
            .annotate(
                total_incomes=Sum(
                    "amount",
                    filter=Q(type=Transaction.Type.INCOME),
                    default=Decimal("0"),
                ),
                total_expenses=Sum(
                    "amount",
                    filter=Q(type=Transaction.Type.EXPENSE),
                    default=Decimal("0"),
                ),
            )
            .order_by("category__name")
        )

        per_category = []
        for row in per_category_qs:
            cat_incomes: Decimal = row["total_incomes"] or Decimal("0")
            cat_expenses: Decimal = row["total_expenses"] or Decimal("0")
            cat_net = cat_incomes - cat_expenses
            per_category.append(
                {
                    "category_id": row["category_id"],
                    "name": row["category__name"],
                    "color": row["category__color"],
                    "total_incomes": cat_incomes,
                    "total_expenses": cat_expenses,
                    "net_balance": cat_net,
                }
            )

        data: dict[str, Any] = {
            "year": year,
            "month": month,
            "total_incomes": total_incomes,
            "total_expenses": total_expenses,
            "net_balance": net_balance,
            "per_category": per_category,
        }
        return Response(data)
