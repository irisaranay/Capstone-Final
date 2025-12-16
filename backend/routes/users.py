from fastapi import APIRouter, HTTPException, Depends, Body
from sqlalchemy.orm import Session
from typing import List
import hashlib
from datetime import datetime, timedelta
from database import get_db
from models import UserDB, NotificationDB, OTPDB
from schemas import UserCreate, UserResponse, UserLogin, UserUpdate
from sqlalchemy import func
import re
from sms_service import send_sms #need verify kay wala na highlight
import random
from sqlalchemy import or_

router = APIRouter(
    prefix="/users",
    tags=["Users"]
)

# ======================================================
# 🔐 PASSWORD HANDLING
# ======================================================
def hash_password(password: str) -> str:
    return hashlib.sha256(password.encode()).hexdigest()

def verify_password(plain: str, hashed: str) -> bool:
    return hash_password(plain) == hashed


# ======================================================
# ☎️ CONTACT NORMALIZATION
# ======================================================
def normalize_contact(contact: str) -> str:
    contact = contact.replace(" ", "").replace("-", "").strip()
    if len(contact) not in [10, 11, 12, 13]:
        raise ValueError("Invalid contact number length")
    if contact.startswith("+63"):
        contact = "0" + contact[3:]
    elif contact.startswith("63"):
        contact = "0" + contact[2:]
    elif contact.startswith("0"):
        pass
    else:
        raise ValueError("Invalid contact number format")
    if len(contact) != 11 or not contact.startswith("09"):
        raise ValueError("Invalid contact number format")
    return contact


# ======================================================
# 🎂 SAFE DOB PARSER
# ======================================================
def safe_dob(dob_value) -> datetime:
    if isinstance(dob_value, datetime):
        return dob_value
    if isinstance(dob_value, str):
        try:
            return datetime.fromisoformat(dob_value)
        except Exception:
            raise HTTPException(status_code=400, detail="Invalid DOB format")
    raise HTTPException(status_code=400, detail="Invalid DOB type")

# ---------------- Name Validation ----------------
def validate_name(name: str, field_name: str):
    """
    Validates that a name only contains letters, spaces, or hyphens.
    Raises HTTPException if invalid.
    """
    if not name or name.strip() == "":
        raise HTTPException(status_code=400, detail=f"{field_name} cannot be empty")

    # Only allow letters, spaces, hyphens, and apostrophes
    if not re.fullmatch(r"[A-Za-z\s'-]+", name.strip()):
        raise HTTPException(
            status_code=400,
            detail=f"{field_name} contains invalid characters. Only letters, spaces, hyphens, and apostrophes are allowed."
        )
    
# ======================================================
# 🧍 REGISTER NEW USER
# ======================================================
@router.post("/", response_model=UserResponse)
def register(user: UserCreate, db: Session = Depends(get_db)):
    # ---------------- Name Validation ----------------
    validate_name(user.firstName, "First name")
    validate_name(user.lastName, "Last name")
    if user.middleName:
        validate_name(user.middleName, "Middle name")

    # ---------------- Normalize Contact ----------------
    try:
        normalized_contact = normalize_contact(user.contact)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

    # ---------------- Check Duplicates ----------------
    if db.query(UserDB).filter(UserDB.contact == normalized_contact).first():
        raise HTTPException(status_code=400, detail="Contact already registered")

    first = user.firstName.strip().lower()
    last = user.lastName.strip().lower()
    existing_user = db.query(UserDB).filter(
        func.lower(func.trim(UserDB.first_name)) == first,
        func.lower(func.trim(UserDB.last_name)) == last
    ).first()

    if existing_user:
        middle = (user.middleName or "").strip()
        if middle:
            raise HTTPException(status_code=400, detail=f"A user named '{user.firstName} {middle} {user.lastName}' already exists.")
        else:
            raise HTTPException(status_code=400, detail=f"A user named '{user.firstName} {user.lastName}' already exists.")

    # ---------------- Photo Required ----------------
    if not user.photo or user.photo.strip() == "":
        raise HTTPException(status_code=400, detail="Photo is required")

    # ---------------- Create UserDB Object ----------------
    db_user = UserDB(
        first_name=user.firstName.strip(),
        middle_name=user.middleName.strip() if user.middleName else None,
        last_name=user.lastName.strip(),
        dob=safe_dob(user.dob),
        gender=user.gender.strip(),
        civil_status=user.civilStatus.strip(),
        contact=normalized_contact,
        purok=user.purok.strip(),
        barangay=user.barangay.strip(),
        city=user.city.strip(),
        province=user.province.strip(),
        postal_code=str(user.postalCode).strip(),
        place_of_birth=user.placeOfBirth.strip() if user.placeOfBirth else None,
        password=hash_password(user.password.strip()),
        photo=user.photo,
        role=user.role.strip() if user.role else "resident",
        status="Pending"
    )

    db.add(db_user)
    db.flush()  # Get db_user.id

    # ---------------- Notify Officials ----------------
    officials = db.query(UserDB).filter(UserDB.role.in_(["captain", "secretary"])).all()
    for o in officials:
        db.add(NotificationDB(
            title="New User Registration",
            message=f"{db_user.first_name} {db_user.last_name} registered.",
            type="registration",
            user_id=o.id,
            created_at=datetime.utcnow()
        ))

    # ---------------- Generate OTP ----------------
    otp_code = generate_otp()
    otp_entry = OTPDB(
        user_id=db_user.id,
        code=otp_code,
        type="contact_verification",
        created_at=datetime.utcnow(),
        expires_at=datetime.utcnow() + timedelta(minutes=5),
        used=False
    )
    db.add(otp_entry)

    # ---------------- Send SMS ----------------
    sms_sent = send_sms(normalized_contact, f"Your OTP code is: {otp_code}")
    if not sms_sent:
        raise HTTPException(status_code=500, detail="Failed to send OTP SMS")

    db.commit()
    db.refresh(db_user)
    db_user.dob = safe_dob(db_user.dob)

    return UserResponse.from_orm(db_user)

# ======================================================
# 🔑 LOGIN
# ======================================================
@router.post("/login")
def login(user: UserLogin, db: Session = Depends(get_db)):
    identifier = user.identifier.strip()
    normalized_contact = None

    # Normalize phone numbers if the input is numeric or starts with +63
    if identifier.replace("+", "").isdigit():
        try:
            normalized_contact = normalize_contact(identifier)
        except ValueError as e:
            raise HTTPException(status_code=400, detail=str(e))

    # Admins (username) fallback if normalized_contact is None
    if normalized_contact:
        db_user = db.query(UserDB).filter(UserDB.contact == normalized_contact).first()
    else:
        db_user = db.query(UserDB).filter(UserDB.username == identifier).first()

    if not db_user:
        raise HTTPException(status_code=404, detail="User not found")

    if not verify_password(user.password, db_user.password):
        raise HTTPException(status_code=401, detail="Incorrect password")

    if db_user.role == "resident" and db_user.status != "Approved":
        raise HTTPException(
            status_code=403,
            detail=f"Resident account not approved. Current status: {db_user.status}"
        )

    db_user.dob = safe_dob(db_user.dob)
    return {
        "user": UserResponse.from_orm(db_user),
        "message": "Login successful — user synced for offline use.",
        "can_offline": True
    }


# ======================================================
# 🔍 VERIFY USER STATUS
# ======================================================
@router.get("/verify/{contact}")
def verify_user_status(contact: str, db: Session = Depends(get_db)):
    try:
        normalized_contact = normalize_contact(contact)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid contact number")

    user = db.query(UserDB).filter(UserDB.contact == normalized_contact).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    return {"contact": normalized_contact, "status": user.status, "role": user.role}


# ======================================================
# 📋 GET ALL USERS
# ======================================================
@router.get("/", response_model=List[UserResponse])
def get_users(db: Session = Depends(get_db)):
    users = db.query(UserDB).all()
    valid_users = []

    for u in users:
        try:
            u.dob = safe_dob(u.dob)
            valid_users.append(UserResponse.from_orm(u))
        except Exception as e:
            print(f"⚠️ Skipping user {u.id}: {e}")

    return valid_users


# ======================================================
# 🔍 GET USER BY ID
# ======================================================
@router.get("/{user_id}", response_model=UserResponse)
def get_user(user_id: int, db: Session = Depends(get_db)):
    db_user = db.query(UserDB).filter(UserDB.id == user_id).first()
    if not db_user:
        raise HTTPException(status_code=404, detail="User not found")

    db_user.dob = safe_dob(db_user.dob)
    return UserResponse.from_orm(db_user)

def generate_otp() -> str:
    return ''.join([str(random.randint(0, 9)) for _ in range(6)])

@router.post("/otp/request")
def request_otp(contact: str, purpose: str = "contact_verification", db: Session = Depends(get_db)):
    try:
        normalized_contact = normalize_contact(contact)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid contact number")

    # user_id = None
    if purpose == "forgot_password":
        user = db.query(UserDB).filter(UserDB.contact == normalized_contact).first()
        if not user:
            raise HTTPException(status_code=404, detail="User not found")
        if user.status != "Approved":
            raise HTTPException(status_code=403, detail="Your account is not approved.")
        user_id = user.id

    # Invalidate previous OTPs for this contact/purpose
    db.query(OTPDB).filter(
        OTPDB.type == purpose,
        (OTPDB.user_id == user_id if user_id else OTPDB.contact == normalized_contact),
        OTPDB.expires_at > datetime.utcnow(),
        OTPDB.used == False
    ).update({"used": True})
    db.commit()

    # Generate new OTP
    otp_code = generate_otp()
    otp_entry = OTPDB(
        user_id=user_id,
        contact=normalized_contact if not user_id else None,
        code=otp_code,
        type=purpose,
        created_at=datetime.utcnow(),
        expires_at=datetime.utcnow() + timedelta(minutes=5),
        used=False
    )
    db.add(otp_entry)
    db.commit()

    # Send SMS
    sms_sent = send_sms(normalized_contact, f"Your OTP code is: {otp_code}")
    if not sms_sent:
        raise HTTPException(status_code=500, detail="Failed to send OTP SMS")

    return {"message": "OTP sent successfully", "otp_created_at": otp_entry.created_at}

@router.post("/otp/verify")
def verify_otp(contact: str, otp: str, purpose: str = "contact_verification", db: Session = Depends(get_db)):
    try:
        normalized_contact = normalize_contact(contact)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid contact number")
    
    otp_entry = None

    # 🔍 If contact_verification → DO NOT REQUIRE USER
    if purpose == "contact_verification":
        otp_entry = (
            db.query(OTPDB)
            .filter(
                OTPDB.contact == normalized_contact,    # <-- use contact
                OTPDB.code == otp,
                OTPDB.type == purpose,
                OTPDB.used == False
            )
            .order_by(OTPDB.created_at.desc())
            .first()
        )

    else:
        # 🔍 for forgot_password → require existing APPROVED user
        user = db.query(UserDB).filter(UserDB.contact == normalized_contact).first()
        if not user:
            raise HTTPException(status_code=404, detail="User not found")

        otp_entry = (
            db.query(OTPDB)
            .filter(
                OTPDB.user_id == user.id,

                OTPDB.code == otp,
                OTPDB.type == purpose,
                OTPDB.used == False
            )
            .order_by(OTPDB.created_at.desc())
            .first()
        )

    if not otp_entry:
        return {
            "success": False,
            "message": "Invalid OTP or wrong OTP purpose"
        }
    
    if otp_entry.expires_at < datetime.utcnow():
        return {
            "success": False,
            "message": "OTP expired"
        }
    
    # Mark as used
    otp_entry.used = True
    db.commit()

    return {
        "message": "OTP verified successfully",
        "purpose": purpose,
        "otp_verified_at": datetime.utcnow()
    }


@router.post("/reset-password")
def reset_password(
    contact: str = Body(..., embed=True),
    new_password: str = Body(..., embed=True),
    db: Session = Depends(get_db)
):
    try:
        normalized_contact = normalize_contact(contact)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid contact number")

    user = db.query(UserDB).filter(UserDB.contact == normalized_contact).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    if user.status != "Approved":
        raise HTTPException(status_code=403, detail="Only approved users can reset password")

    # 🔹 DIRECTLY RESET PASSWORD — NO OTP VERIFICATION
    user.password = hash_password(new_password.strip())
    db.commit()

    return {"message": "Password reset successfully — No OTP verification required."}


# ======================================================
# 🗑️ DELETE USER
# ======================================================
@router.delete("/{user_id}")
def soft_delete_user(user_id: int, db: Session = Depends(get_db)):
    db_user = (
        db.query(UserDB)
        .filter(UserDB.id == user_id, UserDB.is_deleted == False)
        .first()
    )

    if not db_user:
        raise HTTPException(status_code=404, detail="User not found or already deleted")

    db_user.is_deleted = True
    db_user.deleted_at = datetime.utcnow()

    db.commit()
    db.refresh(db_user)

    return {"message": "User successfully soft deleted"}

# ======================================================
# ✔ UPDATE USER STATUS (APPROVE / REJECT) + SEND SMS
# ======================================================
@router.post("/{user_id}/status")
def update_user_status(
    user_id: int,
    new_status: str = Body(...),
    notes: str = Body(None, embed=True),  # optional notes/reason
    db: Session = Depends(get_db)
):
    db_user = db.query(UserDB).filter(UserDB.id == user_id).first()
    if not db_user:
        raise HTTPException(status_code=404, detail="User not found")

    if new_status not in ["Approved", "Pending Approval"]:
        raise HTTPException(status_code=400, detail="Invalid status")

    # Update user status
    db_user.status = new_status
    db_user.notes = notes.strip() if notes else None  # save reason if provided
    db.commit()

    # Build SMS message
    if new_status == "Approved":
        message = (
            f"Hello {db_user.first_name}, your account registration has been APPROVED. "
            "You may now log in to the Barangay Connect System."
        )
    else:  # Pending Approval
        message = (
            f"Hello {db_user.first_name}, your account registration requires verification. "
            "Please visit the barangay office to update your information in the masterlist."
        )

    # Send SMS
    sms_sent = send_sms(db_user.contact, message)
    if not sms_sent:
        raise HTTPException(status_code=500, detail="Failed to send status SMS")

    return {
        "message": f"User status updated to {new_status} and SMS sent.",
        "user_id": user_id,
        "status": new_status,
        "notes": notes
    }


