from sqlalchemy import Column, Integer, String, Text, ForeignKey, DateTime, Boolean, JSON
from sqlalchemy.sql import func
from sqlalchemy.orm import relationship
from database import Base
from sqlalchemy import LargeBinary

# ---------------- User Table ----------------
class UserDB(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    first_name = Column(String, nullable=False)
    middle_name = Column(String, nullable=True)
    last_name = Column(String, nullable=False)
    dob = Column(DateTime, nullable=False)
    gender = Column(String, nullable=False)
    civil_status = Column(String, nullable=False)
    contact = Column(String, unique=True, index=True, nullable=False)
    purok = Column(String, nullable=False)
    barangay = Column(String, nullable=False)
    city = Column(String, nullable=False)
    province = Column(String, nullable=False)
    postal_code = Column(String, nullable=False)
    password = Column(String, nullable=False)
    photo = Column(Text, nullable=True)  # ✅ make nullable=True for flexibility
    role = Column(String, nullable=False, default="Resident")  # ✅ default role
    status = Column(String, default="Pending", nullable=False)
    pending_updates = Column(JSON, nullable=True)
    contact_verified = Column(Boolean, default=False, nullable=False) #need pa ipa verify sa gpt para masendan if not s>
    username = Column(String, unique=True, index=True, nullable=False)
    is_deleted = Column(Boolean, default=False)
    deleted_at = Column(DateTime, nullable=True)
    last_sensitive_update = Column(DateTime, nullable=True)
    created_at = Column(DateTime(timezone=True), default=datetime.utcnow)

    notes = Column(Text, nullable=True)
    marriage_certificate = Column(LargeBinary, nullable=True)


    document_requests = relationship(
        "DocumentRequestDB",
        back_populates="user",
        cascade="all, delete-orphan"
    )
    notifications = relationship(
        "NotificationDB",
        back_populates="user",
        cascade="all, delete-orphan"
    )
    profile_update_requests = relationship(
        "ProfileUpdateRequestDB",
        back_populates="user",
        cascade="all, delete-orphan"
    )


# ---------------- Document Requests Table ----------------
class DocumentRequestDB(Base):
    __tablename__ = "document_requests"

    id = Column(Integer, primary_key=True, index=True)
    document_type = Column(String, nullable=False)
    purpose = Column(String, nullable=False)
    copies = Column(Integer, nullable=False, default=1)
    requirements = Column(Text, nullable=True)
    photo = Column(Text, nullable=True)
    status = Column(String, default="Pending", nullable=False)
    action = Column(String, default="Review", nullable=False)
    notes = Column(Text, nullable=True)
    contact = Column(String, nullable=False, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    authorization_photo = Column(Text,nullable=True)

    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False)
    pickup_date = Column(DateTime(timezone=True), nullable=True)
    is_deleted = Column(Boolean, default=False, nullable=False)
    deleted_at = Column(DateTime(timezone=True), nullable=True)

    rejection_reasons = Column(JSON, nullable=True)
    
    user = relationship("UserDB", back_populates="document_requests")


# ---------------- Notifications Table ----------------
class NotificationDB(Base):
    __tablename__ = "notifications"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(255), nullable=False)
    message = Column(Text, nullable=False)
    type = Column(String(50), default="info", nullable=False)
    is_read = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=True)
    user = relationship("UserDB", back_populates="notifications")

class DocumentTextTemplateDB(Base):
    __tablename__ = "document_text_templates"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(255), nullable=False, unique=True)
    content = Column(Text, nullable=False)
    user_id = Column(Integer, nullable=False)  # who created it
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=True)


# ---------------- Resident Masterlist Table ----------------
class ResidentMasterlistDB(Base):
    __tablename__ = "resident_masterlist"

    id = Column(Integer, primary_key=True, index=True)
    first_name = Column(String, nullable=False, index=True)
    middle_name = Column(String, nullable=True)
    last_name = Column(String, nullable=False, index=True)
    dob = Column(DateTime, nullable=False)
    gender = Column(String, nullable=False)
    purok = Column(String, nullable=True)
    barangay = Column(String, nullable=True)
    city = Column(String, nullable=True)
    province = Column(String, nullable=True)
    number_of_years = Column(Integer, nullable=True)


# ---------------- Template Table ----------------
class DocumentTextTemplateDB(Base):
    __tablename__ = "document_text_templates"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(255), nullable=False, unique=True)
    content = Column(Text, nullable=False)
    user_id = Column(Integer, nullable=False)  # who created it
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=True)
    document_type = Column(String(100), nullable=False)


# ---------------- Barangay Officials Table ---------
class BarangayOfficialDB(Base):
    __tablename__ = "barangay_officials"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(255), nullable=False)
    position = Column(String(255), nullable=False)


# ---------------- Profile Update Table ---------
class ProfileUpdateRequestDB(Base):
    __tablename__ = "profile_update_requests"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)

    # Sensitive fields stored as JSON
    updates = Column(JSON, nullable=False)

    # If a new photo is required
    require_photo_update = Column(Text, nullable=True)

    status = Column(String, nullable=False, default="Pending")  # Pending, Approved, Rejected
    created_at = Column(DateTime, server_default=func.now(), nullable=False)
    updated_at = Column(DateTime, server_default=func.now(), onupdate=func.now(), nullable=False)

    user = relationship("UserDB", back_populates="profile_update_requests")


# ---------------- OTP Codes Table ---------
class OTPDB(Base):
    __tablename__ = "otp_codes"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=True)
    contact = Column(String, nullable=True, index=True)  # for new registration numbers
    code = Column(String, nullable=False)
    type = Column(String, default="contact_verification")  # or 'forgot_password'
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    expires_at = Column(DateTime, nullable=False)
    used = Column(Boolean, default=False, nullable=False)

    user = relationship("UserDB", backref="otps")




