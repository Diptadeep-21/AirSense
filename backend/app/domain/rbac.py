from enum import Enum


class Role(str, Enum):
    ADMIN = "admin"
    CITY_ADMIN = "city_admin"
    ENFORCEMENT_OFFICER = "enforcement_officer"


ALL_AUTHENTICATED_ROLES = [
    Role.ADMIN.value,
    Role.CITY_ADMIN.value,
    Role.ENFORCEMENT_OFFICER.value,
]

ADMIN_AND_CITY = [Role.ADMIN.value, Role.CITY_ADMIN.value]
ENFORCEMENT_AND_CITY = [Role.ADMIN.value, Role.CITY_ADMIN.value, Role.ENFORCEMENT_OFFICER.value]
ADMIN_ONLY = [Role.ADMIN.value]
