# routes/secretary.py
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import List, Optional, Annotated
from database import get_db
from models import ResidentMasterlistDB, UserDB
from schemas import ResidentResponse, ResidentCreate, ResidentUpdate
from .users import safe_dob  # optional helper to format DOB
from datetime import date

router = APIRouter(
    prefix="/secretary",
    tags=["Secretary"]
)

# ======================================================
# 🔐 Dependency: Only secretaries can access
# ======================================================
def get_secretary_or_bhw(user_id: int, db: Session = Depends(get_db)) -> UserDB:
    """
    Allows secretaries and BHW (ID 44) to view residents.
    """
    user = db.query(UserDB).filter(UserDB.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    # Only allow if secretary OR BHW ID 44
    if user.role.lower() != "secretary" and user.id != 44:
        raise HTTPException(status_code=403, detail="Not authorized")
    return user

# ======================================================
# 🔍 Search Residents
# ======================================================
@router.get("/residents", response_model=List[ResidentResponse])
def search_residents(
    query: Optional[str] = Query(None, description="Search by name"),
    purok: Optional[str] = Query(None),
    barangay: Optional[str] = Query(None),
    current_user: Annotated[UserDB, Depends(get_secretary_or_bhw)] = None,
    db: Session = Depends(get_db)
):
    """
    Secretaries and BHW can view/search residents.
    """
    residents_query = db.query(ResidentMasterlistDB)

    if query:
        q = f"%{query.lower()}%"
        residents_query = residents_query.filter(
            (ResidentMasterlistDB.first_name.ilike(q)) |
            (ResidentMasterlistDB.middle_name.ilike(q)) |
            (ResidentMasterlistDB.last_name.ilike(q))
        )

    if purok:
        residents_query = residents_query.filter(ResidentMasterlistDB.purok.ilike(f"%{purok}%"))
    if barangay:
        residents_query = residents_query.filter(ResidentMasterlistDB.barangay.ilike(f"%{barangay}%"))

    residents = residents_query.all()

    for r in residents:
        r.dob = safe_dob(r.dob)

    return [ResidentResponse.from_orm(r) for r in residents]

# ======================================================
# ➕ Add Resident
# ======================================================
@router.post("/residents", response_model=ResidentResponse)
def add_resident(
    resident: ResidentCreate,
    current_user: Annotated[UserDB, Depends(get_current_bhw)] = None,
    db: Session = Depends(get_db)
):
    new_resident = ResidentMasterlistDB(**resident.dict())
    db.add(new_resident)
    db.commit()
    db.refresh(new_resident)
    new_resident.dob = safe_dob(new_resident.dob)
    return ResidentResponse.from_orm(new_resident)

# ======================================================
# ✏️ Edit/Update Resident
# ======================================================
@router.put("/residents/{resident_id}", response_model=ResidentResponse)
def update_resident(
    resident_id: int,
    resident: ResidentUpdate,
    current_user: Annotated[UserDB, Depends(get_current_bhw)] = None,
    db: Session = Depends(get_db)
):
    existing = db.query(ResidentMasterlistDB).filter(ResidentMasterlistDB.id == resident_id).first()
    if not existing:
        raise HTTPException(status_code=404, detail="Resident not found")

    for key, value in resident.dict(exclude_unset=True).items():
        setattr(existing, key, value)

    db.commit()
    db.refresh(existing)
    existing.dob = safe_dob(existing.dob)
    return ResidentResponse.from_orm(existing)

# ======================================================
# 🗑️ Delete Resident
# ======================================================
@router.delete("/residents/{resident_id}")
def delete_resident(
    resident_id: int,
    current_user: Annotated[UserDB, Depends(get_current_bhw)] = None,
    db: Session = Depends(get_db)
):
    existing = db.query(ResidentMasterlistDB).filter(ResidentMasterlistDB.id == resident_id).first()
    if not existing:
        raise HTTPException(status_code=404, detail="Resident not found")

    db.delete(existing)
    db.commit()
    return {"detail": "Resident deleted successfully"}
