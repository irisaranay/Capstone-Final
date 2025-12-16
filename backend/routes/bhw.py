from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import Annotated, Optional
from database import get_db
from models import ResidentMasterlistDB, UserDB
from schemas import ResidentCreate, ResidentResponse
from .notifications import create_notification
from .users import safe_dob

router = APIRouter(prefix="/bhw", tags=["BHW"])

# ============================================================
# 🔐 Only BHW Can Access
# ============================================================
def get_current_bhw(user_id: int, db: Session = Depends(get_db)) -> UserDB:
    user = db.query(UserDB).filter(UserDB.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    if user.role.lower() != "bhw":
        raise HTTPException(status_code=403, detail="Not authorized (BHW only)")
    return user

# ============================================================
# ➕ Add Resident (BHW → Notify Secretary)
# ============================================================
@router.post("/residents", response_model=ResidentResponse)
def bhw_add_resident(
    resident: ResidentCreate,
    current_user: Annotated[UserDB, Depends(get_current_bhw)],
    db: Session = Depends(get_db)
):
    new_resident = ResidentMasterlistDB(**resident.dict())
    db.add(new_resident)
    db.commit()
    db.refresh(new_resident)

    new_resident.dob = safe_dob(new_resident.dob)

    # Notify Secretary
    create_notification(
        db=db,
        user_id=None,  # None for staff notifications
        title="BHW added a new resident",
        message=f"{current_user.first_name} added {new_resident.first_name} {new_resident.last_name}",
        notif_type="bhw_action"
    )

    return ResidentResponse.from_orm(new_resident)

# ============================================================
# 🔍 View All Residents (BHW)
# ============================================================
@router.get("/residents", response_model=list[ResidentResponse])
def bhw_view_residents(
    current_user: Annotated[UserDB, Depends(get_current_bhw)],
    db: Session = Depends(get_db)
):
    residents = db.query(ResidentMasterlistDB).all()
    for r in residents:
        r.dob = safe_dob(r.dob)
    return [ResidentResponse.from_orm(r) for r in residents]

# ============================================================
# ✏️ Update Resident (BHW → Notify Secretary)
# ============================================================
@router.put("/residents/{resident_id}", response_model=ResidentResponse)
def bhw_update_resident(
    resident_id: int,
    resident: ResidentCreate,
    current_user: Annotated[UserDB, Depends(get_current_bhw)],
    db: Session = Depends(get_db)
):
    existing = db.query(ResidentMasterlistDB).filter(ResidentMasterlistDB.id == resident_id).first()
    if not existing:
        raise HTTPException(status_code=404, detail="Resident not found")

    for key, value in resident.dict().items():
        setattr(existing, key, value)

    db.commit()
    db.refresh(existing)
    existing.dob = safe_dob(existing.dob)

    # Notify Secretary
    create_notification(
        db=db,
        user_id=None,
        title="BHW updated a resident",
        message=f"{current_user.first_name} updated resident ID {resident_id}",
        notif_type="bhw_action"
    )

    return ResidentResponse.from_orm(existing)

# ============================================================
# 🗑️ Delete Resident (BHW → Notify Secretary)
# ============================================================
@router.delete("/residents/{resident_id}")
def bhw_delete_resident(
    resident_id: int,
    current_user: Annotated[UserDB, Depends(get_current_bhw)],
    db: Session = Depends(get_db)
):
    existing = db.query(ResidentMasterlistDB).filter(ResidentMasterlistDB.id == resident_id).first()
    if not existing:
        raise HTTPException(status_code=404, detail="Resident not found")

    db.delete(existing)
    db.commit()

    # Notify Secretary
    create_notification(
        db=db,
        user_id=None,
        title="BHW deleted a resident",
        message=f"{current_user.first_name} deleted resident ID {resident_id}",
        notif_type="bhw_action"
    )

    return {"detail": "Resident deleted successfully by BHW"}
