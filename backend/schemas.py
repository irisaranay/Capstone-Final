from pydantic import BaseModel, Field, ConfigDict
from datetime import datetime
from typing import Optional, Dict

# ---------------- User Schemas ----------------
class UserCreate(BaseModel):
    firstName: str = Field(..., alias="first_name")
    middleName: Optional[str] = Field(None, alias="middle_name")
    lastName: str = Field(..., alias="last_name")
    dob: datetime
    gender: str
    civilStatus: str = Field(..., alias="civil_status")
    contact: str
    purok: str
    barangay: str
    city: str
    province: str
    postalCode: str = Field(..., alias="postal_code")
    password: str
    photo: str
    role: Optional[str] = "resident"

    model_config = ConfigDict(from_attributes=True, populate_by_name=True)


class UserLogin(BaseModel):
    contact: str
    password: str


class UserUpdate(BaseModel):
    firstName: Optional[str] = Field(None, alias="first_name")
    middleName: Optional[str] = Field(None, alias="middle_name")
    lastName: Optional[str] = Field(None, alias="last_name")
    dob: Optional[datetime] = None
    gender: Optional[str] = None
    civilStatus: Optional[str] = Field(None, alias="civil_status")
    contact: Optional[str] = None
    purok: Optional[str] = None
    barangay: Optional[str] = None
    city: Optional[str] = None
    province: Optional[str] = None
    postalCode: Optional[str] = Field(None, alias="postal_code")
    photo: Optional[str] = None
    role: Optional[str] = None
    status: Optional[str] = None
    password: Optional[str] = None  # ✅ optional during update

    model_config = ConfigDict(from_attributes=True, populate_by_name=True)


class UserInfoResponse(BaseModel):
    firstName: str = Field(..., alias="first_name")
    middleName: Optional[str] = Field(None, alias="middle_name")
    lastName: str = Field(..., alias="last_name")
    photo: Optional[str] = None
    purok: Optional[str] = None  # ✅ Add this
    gender: Optional[str] = None  # ✅ new field
    dob: Optional[datetime] = None
    place_of_birth: Optional[str] = Field(None, alias="place_of_birth")
    barangay: Optional[str] = None
    city: Optional[str] = None
    
    model_config = ConfigDict(from_attributes=True, populate_by_name=True)


class UserResponse(BaseModel):
    id: int
    firstName: str = Field(..., alias="first_name")
    middleName: Optional[str] = Field(None, alias="middle_name")
    lastName: str = Field(..., alias="last_name")
    dob: datetime
    gender: str
    civilStatus: str = Field(..., alias="civil_status")
    contact: str
    purok: str
    barangay: str
    city: str
    province: str
    postalCode: str = Field(..., alias="postal_code")
    placeOfBirth: Optional[str] = Field(None, alias="place_of_birth")
    photo: Optional[str] = None
    role: str
    status: str

    model_config = ConfigDict(from_attributes=True, populate_by_name=True)

# ---------------Rejection Schema ---------------------
class RejectionReasons(BaseModel):
    noID: bool = False
    blurryPhoto: bool = False
    wrongZone: bool = False
    duplicate: bool = False
    notFound: bool = False
    other: Optional[str] = None
    
# ---------------- Document Request Schemas ----------------
class DocumentRequest(BaseModel):
    documentType: str
    purpose: str
    copies: int = 1
    requirements: Optional[str] = None
    authorizationPhoto: Optional[str] = None
    contact: str
    notes: Optional[str] = None
    extra: Optional[dict] = None
    rejectionReasons: Optional[RejectionReasons] = None

    model_config = ConfigDict(from_attributes=True)


class DocumentRequestUpdate(BaseModel):
    documentType: Optional[str] = None
    purpose: Optional[str] = None
    copies: Optional[int] = None
    requirements: Optional[str] = None
    photo: Optional[str] = None
    notes: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)


class DocumentRequestResponse(BaseModel):
    id: int
    documentType: str
    purpose: str
    copies: int
    requirements: Optional[str] = None
    authorizationPhoto: Optional[str] = None
    contact: str
    notes: Optional[str] = None
    status: str
    action: Optional[str] = None
    user_id: Optional[int] = None
    pickup_date: Optional[datetime] = None
    created_at: datetime
    updated_at: Optional[datetime] = None
    user: Optional[UserInfoResponse]
    extra: Optional[dict] = None

    model_config = ConfigDict(from_attributes=True)

# ---------------- Status Update Schema ----------------
class StatusUpdate(BaseModel):
    id: int
    status: str
    action: Optional[str] = None
    notes: Optional[str] = None


# ---------------- Notification Schema ----------------
class NotificationResponse(BaseModel):
    id: int
    title: str
    message: str
    type: str
    is_read: bool
    created_at: datetime
    user_id: Optional[int]

    model_config = ConfigDict(from_attributes=True)



# ---------------- Seed Residents Schemas ----------------
class ResidentBase(BaseModel):
    first_name: str
    middle_name: Optional[str] = None
    last_name: str
    dob: datetime
    gender: str
    purok: Optional[str] = None
    barangay: Optional[str] = None
    city: Optional[str] = None
    province: Optional[str] = None
    number_of_years: Optional[int] = None

    model_config = ConfigDict(from_attributes=True)


class ResidentResponse(ResidentBase):
    id: int

    model_config = ConfigDict(from_attributes=True)


# ---------------- Template Schemas ----------------
class TemplateCreate(BaseModel):
    title: str
    content: str
    user_id: int
    documentType: str

class TemplateUpdate(BaseModel):
    title: Optional[str] = None
    content: Optional[str] = None
    documentType: str | None = None   

class TemplateResponse(BaseModel):
    id: int
    title: str
    content: str
    user_id: int
    documentType: str
    created_at: datetime
    updated_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)



class ProfileUpdateRequestSensitive(BaseModel):
    firstName: Optional[str] = Field(None, alias="first_name")
    middleName: Optional[str] = Field(None, alias="middle_name")
    lastName: Optional[str] = Field(None, alias="last_name")
    dob: Optional[datetime] = None
    gender: Optional[str] = None
    civilStatus: Optional[str] = Field(None, alias="civil_status")
    photo: Optional[str] = None
    contact: Optional[str] = None  # verification needed
    require_photo_update: str | None = None

    placeOfBirth: Optional[str] = Field(None, alias="place_of_birth")  # ✅ alias matches
    model_config = ConfigDict(from_attributes=True, populate_by_name=True, validate_by_name=True)
# Direct-update fields

class ProfileUpdateRequestDirect(BaseModel):
    purok: Optional[str] = None
    barangay: Optional[str] = None
    city: Optional[str] = None
    province: Optional[str] = None
    password: Optional[str] = None

    model_config = ConfigDict(from_attributes=True, populate_by_name=True)


class ProfileUpdateResponse(BaseModel):
    user_id: int
    applied_updates: Dict[str, Optional[str]] = {}  # Directly updated fields
    pending_updates: Dict[str, Optional[str]] = {}  # Sensitive fields pending approval
    require_photo_update: Optional[str] = None
    status: str
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


# ---------------- OTP for Contact Verification ----------------
class ContactVerificationRequest(BaseModel):
    new_contact: str

    model_config = ConfigDict(from_attributes=True)


class ContactVerificationResponse(BaseModel):
    user_id: int
    new_contact: str
    otp_sent: bool
    otp_created_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)


class BarangayOfficialBase(BaseModel):
    name: str
    position: str

class BarangayOfficialCreate(BarangayOfficialBase):
    pass

class BarangayOfficialUpdate(BaseModel):
    name: str | None = None
    position: str | None = None

class BarangayOfficialResponse(BarangayOfficialBase):
    id: int

    class Config:
        orm_mode = True



# ---------------- Resident Schemas ----------------
class ResidentCreate(ResidentBase):
    """Schema for creating a new resident"""
    pass  # all fields required same as ResidentBase

class ResidentUpdate(BaseModel):
    """Schema for updating an existing resident (partial update allowed)"""
    first_name: Optional[str] = None
    middle_name: Optional[str] = None
    last_name: Optional[str] = None
    dob: Optional[datetime] = None
    gender: Optional[str] = None
    purok: Optional[str] = None
    barangay: Optional[str] = None
    city: Optional[str] = None
    province: Optional[str] = None
    number_of_years: Optional[int] = None

    model_config = ConfigDict(from_attributes=True)



class AdminForgotPasswordRequest(BaseModel):
    username: str

class AdminForgotPasswordResponse(BaseModel):
    message: str
    sent_to: str
    user_id: int

# Verify OTP
class AdminVerifyOTPRequest(BaseModel):
    user_id: int
    otp: str

class AdminVerifyOTPResponse(BaseModel):
    message: str

# Reset Password
class AdminResetPasswordRequest(BaseModel):
    user_id: int
    new_password: str

class AdminResetPasswordResponse(BaseModel):
    message: str

# Change Own Password
class AdminChangePasswordRequest(BaseModel):
    user_id: int
    old_password: str
    new_password: str

class AdminChangePasswordResponse(BaseModel):
    message: str

# Update Own Contact
class UpdateOwnContactRequest(BaseModel):
    user_id: int
    new_contact: str

class UpdateOwnContactResponse(BaseModel):
    message: str
    model_config = ConfigDict(from_attributes=True, populate_by_name=True)

class ProfileUpdateResponse(BaseModel):
    user_id: int
    applied_updates: Dict[str, Optional[str]] = {}  # Directly updated fields
    pending_updates: Dict[str, Optional[str]] = {}  # Sensitive fields pending approval
    require_photo_update: Optional[str] = None
    status: str
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


# ---------------- OTP for Contact Verification ----------------
class ContactVerificationRequest(BaseModel):
    new_contact: str

    model_config = ConfigDict(from_attributes=True)


class ContactVerificationResponse(BaseModel):
    user_id: int
    new_contact: str
    otp_sent: bool
    otp_created_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)