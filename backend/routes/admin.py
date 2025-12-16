from fastapi import APIRouter, Depends, HTTPException, Body, UploadFile, File, Query
from sqlalchemy.orm import Session
from datetime import datetime, timedelta
import os
import hashlib
import random

from database import get_db
from models import UserDB, OTPDB
from sms_service import send_sms   # <-- integrate SMS service
from schemas import (
    AdminForgotPasswordRequest,
    AdminForgotPasswordResponse,
    AdminVerifyOTPRequest,
    AdminVerifyOTPResponse,
    AdminResetPasswordRequest,
    AdminResetPasswordResponse,
    AdminChangePasswordRequest,
    AdminChangePasswordResponse,
    UpdateOwnContactRequest,
    UpdateOwnContactResponse
)


router = APIRouter(prefix="/admin", tags=["Admin"])


# ======================================================
# 📌 Password Hashing Utilities
# ======================================================

def hash_password(password: str):
    return hashlib.sha256(password.encode()).hexdigest()


def verify_password(plain, hashed):
    return hash_password(plain) == hashed


# ======================================================
# 🔐 ADMIN LOGIN (username only)
# ======================================================

@router.post("/login")
def admin_login(username: str = Body(...), password: str = Body(...), db: Session = Depends(get_db)):
    user = db.query(UserDB).filter(UserDB.username == username).first()

    if not user:
        raise HTTPException(status_code=404, detail="Admin user not found")
    if user.role not in ["captain", "secretary", "bhw"]:
        raise HTTPException(status_code=403, detail="Not an admin account")
    if not verify_password(password, user.password):
        raise HTTPException(status_code=401, detail="Incorrect password")

    return {
        "message": "Admin login successful",
        "role": user.role,
        "id": user.id,
        "photo": user.photo
    }


# ======================================================
# 🔥 ADMIN FORGOT PASSWORD (send OTP via SMS)
# ======================================================
@router.post("/forgot-password", response_model=AdminForgotPasswordResponse)
def admin_forgot_password(payload: AdminForgotPasswordRequest, db: Session = Depends(get_db)):
    username = payload.username
    user = db.query(UserDB).filter(UserDB.username == username).first()

    if not user:
        raise HTTPException(status_code=404, detail="Username not found")
    if user.role not in ["secretary", "captain", "bhw"]:
        raise HTTPException(status_code=403, detail="Not an admin account")

    # Generate 6-digit OTP
    otp_code = str(random.randint(100000, 999999))

    otp = OTPDB(
        user_id=user.id,
        contact=user.contact,
        code=otp_code,
        type="forgot_password",
        expires_at=datetime.utcnow() + timedelta(minutes=5),
    )

    db.add(otp)
    db.commit()

    sms_message = f"Your Barangay Admin password reset OTP is {otp_code}. Valid for 5 minutes."
    normalized_contact = normalize_ph_number(user.contact)
    sms_result = send_sms(normalized_contact, sms_message)

    if "error" in sms_result:
        raise HTTPException(status_code=500, detail=f"SMS failed: {sms_result['error']}")

    masked = "*****" + normalized_contact[-4:]
    return {
        "message": "OTP sent via SMS",
        "sent_to": masked,
        "user_id": user.id
    }

@router.post("/verify-otp", response_model=AdminVerifyOTPResponse)
def verify_admin_otp(payload: AdminVerifyOTPRequest, db: Session = Depends(get_db)):

    otp_record = (
        db.query(OTPDB)
        .filter(
            OTPDB.user_id == payload.user_id,
            OTPDB.code == payload.otp,
            OTPDB.type == "forgot_password",
            OTPDB.used == False
        )
        .order_by(OTPDB.id.desc())
        .first()
    )

    if not otp_record:
        raise HTTPException(status_code=400, detail="Invalid OTP")

    if otp_record.expires_at < datetime.utcnow():
        raise HTTPException(status_code=400, detail="OTP expired")

    # mark OTP as used
    otp_record.used = True
    db.commit()

    return {"message": "OTP verified"}



# ======================================================
# 🔐 RESET ADMIN PASSWORD
# ======================================================

@router.post("/reset-password")
def admin_reset_password(
    user_id: int = Body(...),
    new_password: str = Body(...),
    db: Session = Depends(get_db)
):
    user = db.query(UserDB).filter(UserDB.id == user_id).first()

    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    if user.role not in ["secretary", "captain", "bhw"]:
        raise HTTPException(status_code=403, detail="Not an admin account")

    user.password = hash_password(new_password)
    db.commit()

    return {"message": "Password changed successfully"}


# ======================================================
# 🔑 CHANGE OWN PASSWORD
# ======================================================

@router.post("/change-password")
def change_own_password(
    user_id: int,
    old_password: str = Body(...),
    new_password: str = Body(...),
    db: Session = Depends(get_db)
):
    user = db.query(UserDB).filter(UserDB.id == user_id).first()

    if not user or user.role not in ["captain", "secretary", "bhw"]:
        raise HTTPException(status_code=404, detail="Admin not found")

    if not verify_password(old_password, user.password):
        raise HTTPException(status_code=400, detail="Old password is incorrect")

    user.password = hash_password(new_password)
    db.commit()

    return {"message": "Password changed successfully"}


# ======================================================
# 🔥 CAPTAIN → RESET SECRETARY PASSWORD
# ======================================================

@router.post("/reset-secretary-password")
def captain_reset_secretary(
    captain_id: int,
    new_password: str = Body(...),
    db: Session = Depends(get_db)
):
    captain = db.query(UserDB).filter(UserDB.id == captain_id, UserDB.role == "captain").first()
    if not captain:
        raise HTTPException(status_code=403, detail="Only captain can perform this action")

    secretary = db.query(UserDB).filter(UserDB.role == "secretary").first()
    if not secretary:
        raise HTTPException(status_code=404, detail="Secretary account not found")

    secretary.password = hash_password(new_password)
    db.commit()

    return {"message": "Secretary password reset by captain"}


# ======================================================
# 📱 CAPTAIN → UPDATE SECRETARY CONTACT
# ======================================================

@router.post("/update-secretary-contact")
def update_secretary_contact(
    captain_id: int,
    new_contact: str = Body(...),
    db: Session = Depends(get_db)
):
    captain = db.query(UserDB).filter(UserDB.id == captain_id, UserDB.role == "captain").first()
    if not captain:
        raise HTTPException(status_code=403, detail="Only captain can change secretary contact")

    secretary = db.query(UserDB).filter(UserDB.role == "secretary").first()
    if not secretary:
        raise HTTPException(status_code=404, detail="Secretary account not found")

    secretary.contact = new_contact
    db.commit()

    return {"message": "Secretary contact updated successfully"}


# ======================================================
# 📝 CAPTAIN → UPDATE SECRETARY PROFILE
# ======================================================

@router.post("/update-secretary-profile")
def update_secretary_profile(
    captain_id: int,
    first_name: str = Body(...),
    middle_name: str = Body(None),
    last_name: str = Body(...),
    username: str = Body(...),
    db: Session = Depends(get_db)
):
    captain = db.query(UserDB).filter(UserDB.id == captain_id, UserDB.role == "captain").first()
    if not captain:
        raise HTTPException(status_code=403, detail="Only captain can update secretary profile")

    secretary = db.query(UserDB).filter(UserDB.role == "secretary").first()
    if not secretary:
        raise HTTPException(status_code=404, detail="Secretary account not found")

    secretary.first_name = first_name
    secretary.middle_name = middle_name
    secretary.last_name = last_name
    secretary.username = username

    db.commit()

    return {"message": "Secretary profile updated successfully"}


# ======================================================
# 📝 SECRETARY → UPDATE OWN PROFILE
# ======================================================

@router.post("/update-own-profile")
def update_own_profile(
    user_id: int,
    first_name: str = Body(...),
    middle_name: str = Body(None),
    last_name: str = Body(...),
    username: str = Body(...),
    contact: str = Body(...),
    db: Session = Depends(get_db)
):
    user = db.query(UserDB).filter(
        UserDB.id == user_id,
        UserDB.role.in_(["secretary", "bhw"])
    ).first()

    if not user:
        raise HTTPException(status_code=403, detail="Only secretary or BHW can update their profile")

    user.first_name = first_name
    user.middle_name = middle_name
    user.last_name = last_name
    user.username = username
    user.contact = contact

    db.commit()

    return {"message": f"{user.role.capitalize()} profile updated successfully"}

# ======================================================
# 📸 UPDATE ADMIN PHOTO
# ======================================================

UPLOAD_DIR = "uploads/admin_photos"
os.makedirs(UPLOAD_DIR, exist_ok=True)

@router.post("/update-photo")
async def update_admin_photo(
    user_id: int,
    file: UploadFile = File(...),
    db: Session = Depends(get_db)
):
    user = db.query(UserDB).filter(UserDB.id == user_id).first()

    if not user or user.role not in ["captain", "secretary", "bhw"]:
        raise HTTPException(status_code=404, detail="Admin not found")

    if not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="Invalid file type")

    ext = file.filename.split(".")[-1]
    filename = f"admin_{user_id}_{int(datetime.now().timestamp())}.{ext}"
    file_path = os.path.join(UPLOAD_DIR, filename)

    with open(file_path, "wb") as buffer:
        buffer.write(await file.read())

    user.photo = filename
    db.commit()

    return {
        "message": "Photo updated successfully",
        "photo": filename,
        "photo_url": f"/static/admin_photos/{filename}"
    }


# ======================================================
# 📌 GET SECRETARY INFO
# ======================================================

@router.get("/secretary-info")
def get_secretary_info(db: Session = Depends(get_db)):
    secretary = db.query(UserDB).filter(UserDB.role == "secretary" and "bhw").first()
    if not secretary:
        raise HTTPException(status_code=404, detail="Secretary not found")
    
    return {
        "id": secretary.id,
        "first_name": secretary.first_name,
        "middle_name": secretary.middle_name,
        "last_name": secretary.last_name,
        "username": secretary.username,
        "contact": secretary.contact,
        "photo_url": secretary.photo
    }


# ======================================================
# 📝 SECRETARY → UPDATE OWN CONTACT
# ======================================================
@router.post("/update-own-contact")
def update_own_contact(
    user_id: int = Query(...),
    new_contact: str = Query(...),
    db: Session = Depends(get_db)
):
    user = db.query(UserDB).filter(
        UserDB.id == user_id,
        UserDB.role.in_(["secretary", "bhw"])
    ).first()

    if not user:
        raise HTTPException(status_code=403, detail="Only secretary or BHW can update their contact")

    user.contact = new_contact
    db.commit()
    return {"message": "Contact updated successfully"}

def normalize_ph_number(contact: str):
    contact = contact.strip()

    # +63XXXXXXXXXX → 09XXXXXXXXX
    if contact.startswith("+63"):
        return "0" + contact[3:]

    # 63XXXXXXXXXX → 09XXXXXXXXX
    if contact.startswith("63") and len(contact) == 12:
        return "0" + contact[2:]

    return contact
