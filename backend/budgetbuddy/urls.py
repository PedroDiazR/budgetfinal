"""
URL configuration for budgetbuddy project.

The `urlpatterns` list routes URLs to views. For more information please see:
    https://docs.djangoproject.com/en/5.2/topics/http/urls/
"""
from django.contrib import admin
from django.urls import include, path
from django.shortcuts import redirect

urlpatterns = [
    path("", lambda request: redirect("/api/v1/", permanent=False)),
    path("admin/", admin.site.urls),
    path("api/v1/", include("core.urls")),
]
