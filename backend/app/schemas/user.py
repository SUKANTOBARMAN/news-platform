"""
Module 2 — Identity & Access Management schema (সম্পূর্ণ)
নিয়ম: response schema-তে model_config = {"from_attributes": True} বাধ্যতামূলক,
নাহলে route থেকে SQLAlchemy object সরাসরি রিটার্ন করলে serialize করতে পারবে না।
"""
from datetime import datetime

from pydantic import BaseModel, EmailStr, Field


# ── User ──
class UserBase(BaseModel):
    first_name: str
    last_name: str
    email: EmailStr | None = None
    phone: str | None = None


class UserCreate(UserBase):
    password: str = Field(min_length=8, max_length=72)  # bcrypt ৭২ বাইটের পরে কাটে


class RoleOut(BaseModel):
    model_config = {"from_attributes": True}
    id: int
    name: str


class UserOut(UserBase):
    model_config = {"from_attributes": True}

    # আউটপুটে EmailStr নয় -- admin@localhost বা .local ডোমেইনের পুরোনো/সিড করা
    # ইমেইল থাকলে response validation ফেল করে পুরো তালিকা 500 দিত।
    email: str | None = None
    id: int
    is_journalist: bool
    preferred_locale: str
    is_active: bool = True
    email_verified_at: datetime | None = None
    last_login_at: datetime | None = None
    created_at: datetime
    roles: list[RoleOut] = []


# ── Auth (login/token) ──
class LoginIn(BaseModel):
    email: EmailStr
    password: str


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    refresh_token: str | None = None
    expires_in: int | None = None


class RefreshIn(BaseModel):
    refresh_token: str


class ForgotPasswordIn(BaseModel):
    email: EmailStr


class ResetPasswordIn(BaseModel):
    token: str
    new_password: str = Field(min_length=10, max_length=72)


class VerifyEmailIn(BaseModel):
    token: str


class SessionOut(BaseModel):
    family_id: str
    device_label: str | None = None
    ip_address: str | None = None
    created_at: datetime
    last_used_at: datetime | None = None
    is_current: bool = False


# ── OTP ──
class OtpRequestIn(BaseModel):
    phone_or_email: str
    purpose: str = "login"  # login, email_verify, phone_verify, password_reset


class OtpVerifyIn(BaseModel):
    phone_or_email: str
    otp_code: str
    purpose: str = "login"


# ── User Device ──
class UserDeviceCreate(BaseModel):
    device_fingerprint: str
    platform: str  # ios, android, web, desktop
    fcm_token: str | None = None


class UserDeviceOut(BaseModel):
    model_config = {"from_attributes": True}
    id: int
    platform: str
    device_fingerprint: str
    is_notifications_enabled: bool
    last_active_at: datetime | None = None


# ── Role & Permission (admin) ──
class PermissionOut(BaseModel):
    model_config = {"from_attributes": True}
    id: int
    name: str


class RoleCreate(BaseModel):
    name: str


class RoleDetailOut(BaseModel):
    model_config = {"from_attributes": True}
    id: int
    name: str
    permissions: list[PermissionOut] = []


class RolePermissionsIn(BaseModel):
    permission_ids: list[int]


class AssignRoleIn(BaseModel):
    role_id: int

class UserAdminUpdate(BaseModel):
    first_name: str | None = Field(default=None, min_length=1, max_length=100)
    last_name: str | None = Field(default=None, min_length=1, max_length=100)
    phone: str | None = Field(default=None, max_length=20)
    preferred_locale: str | None = Field(default=None, max_length=10)


class UserSuspendIn(BaseModel):
    reason: str | None = None


class RoleUpdate(BaseModel):
    name: str = Field(min_length=2, max_length=100)


class ProfileUpdate(BaseModel):
    first_name: str | None = Field(default=None, min_length=1, max_length=100)
    last_name: str | None = Field(default=None, min_length=1, max_length=100)
    phone: str | None = Field(default=None, max_length=20)
    preferred_locale: str | None = Field(default=None, max_length=10)


class ChangePasswordIn(BaseModel):
    current_password: str = Field(max_length=72)
    new_password: str = Field(min_length=10, max_length=72)


class DeviceUpdate(BaseModel):
    is_notifications_enabled: bool | None = None
    fcm_token: str | None = None
