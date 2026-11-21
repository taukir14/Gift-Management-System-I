from rest_framework.permissions import BasePermission


def _is_admin_user(user) -> bool:
    if not user or not user.is_authenticated:
        return False
    if user.is_superuser or user.is_staff:
        return True
    return user.groups.filter(name__iexact='ADMIN').exists()


def _is_volunteer_user(user) -> bool:
    if not user or not user.is_authenticated:
        return False
    if _is_admin_user(user):
        return True
    return user.groups.filter(name__iexact='VOLUNTEER').exists()


class IsFestAdmin(BasePermission):
    """
    Allows full access exclusively to BAUST CSE Fest Admins (staff/superuser or 'ADMIN' group).
    """

    message = 'Admin privileges required for inventory, kit, prize, and analytics operations.'

    def has_permission(self, request, view) -> bool:
        return _is_admin_user(request.user)


class IsVolunteerOrAdmin(BasePermission):
    """
    Allows access to authenticated Volunteers and Admins for QR scanning and gift handovers.
    """

    message = 'Volunteer or Admin privileges required to scan QR codes and hand over gifts.'

    def has_permission(self, request, view) -> bool:
        return _is_volunteer_user(request.user)
