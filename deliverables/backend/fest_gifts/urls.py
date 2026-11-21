from django.urls import include, path
from rest_framework.routers import DefaultRouter
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView

from .views import (
    DashboardStatsView,
    GiftHandoverView,
    GiftItemViewSet,
    GiftKitViewSet,
    KitItemViewSet,
    PrizeViewSet,
    RecipientScanView,
    RecipientViewSet,
)

router = DefaultRouter()
router.register(r'items', GiftItemViewSet, basename='gift-item')
router.register(r'kits', GiftKitViewSet, basename='gift-kit')
router.register(r'kit-items', KitItemViewSet, basename='kit-item')
router.register(r'recipients', RecipientViewSet, basename='recipient')
router.register(r'prizes', PrizeViewSet, basename='prize')

urlpatterns = [
    # JWT Auth endpoints
    path('auth/token/', TokenObtainPairView.as_view(), name='token_obtain_pair'),
    path('auth/token/refresh/', TokenRefreshView.as_view(), name='token_refresh'),

    # QR Verification & Atomic Handover
    path(
        'recipients/scan/<str:qr_code_hash>/',
        RecipientScanView.as_view(),
        name='recipient-scan',
    ),
    path(
        'distributions/handover/',
        GiftHandoverView.as_view(),
        name='gift-handover',
    ),

    # Live Analytics
    path(
        'dashboard/stats/',
        DashboardStatsView.as_view(),
        name='dashboard-stats',
    ),

    # CRUD ViewSets
    path('', include(router.urls)),
]
