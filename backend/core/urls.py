from django.urls import include, path
from rest_framework.routers import DefaultRouter
from rest_framework_simplejwt.views import TokenRefreshView

from .views import (
    AccountViewSet,
    CategoryViewSet,
    EmailTokenObtainPairView,
    MeView,
    RegisterView,
    ReportsOverviewView,
    TransactionViewSet,
)

router = DefaultRouter()
router.register(r"accounts", AccountViewSet, basename="account")
router.register(r"categories", CategoryViewSet, basename="category")
router.register(r"transactions", TransactionViewSet, basename="transaction")

urlpatterns = [
    # Auth
    path("auth/register/", RegisterView.as_view(), name="auth-register"),
    path("auth/login/", EmailTokenObtainPairView.as_view(), name="auth-login"),
    path("auth/refresh/", TokenRefreshView.as_view(), name="auth-refresh"),

    # Current user
    path("me/", MeView.as_view(), name="me"),

    # Reports
    path("reports/overview/", ReportsOverviewView.as_view(), name="reports-overview"),

    # Viewsets / resources
    path("", include(router.urls)),
]
