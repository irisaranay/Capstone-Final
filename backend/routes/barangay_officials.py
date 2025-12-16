from fastapi import APIRouter, Depends, HTTPException, Body
from sqlalchemy.orm import Session
from typing import List

from database import get_db
from models import BarangayOfficialDB
from schemas import BarangayOfficialCreate, BarangayOfficialUpdate, BarangayOfficialResponse

router = APIRouter(prefix="/barangay_officials", tags=["Barangay Officials"])

# ------------------- CREATE -------------------
@router.post("/", response_model=BarangayOfficialResponse)
def create_official(payload: BarangayOfficialCreate = Body(...), db: Session = Depends(get_db)):
    official = BarangayOfficialDB(
        name=payload.name.strip(),
        position=payload.position.strip()
    )
    db.add(official)
    db.commit()
    db.refresh(official)
    return official

# ------------------- UPDATE -------------------
@router.put("/{official_id}", response_model=BarangayOfficialResponse)
def update_official(official_id: int, payload: BarangayOfficialUpdate = Body(...), db: Session = Depends(get_db)):
    official = db.query(BarangayOfficialDB).filter(BarangayOfficialDB.id == official_id).first()
    if not official:
        raise HTTPException(status_code=404, detail="Official not found")

    if payload.name is not None:
        official.name = payload.name.strip()
    if payload.position is not None:
        official.position = payload.position.strip()
    
    db.commit()
    db.refresh(official)
    return official

# ------------------- GET ALL -------------------
@router.get("/", response_model=List[BarangayOfficialResponse])
def get_officials(db: Session = Depends(get_db)):
    return db.query(BarangayOfficialDB).all()

# ------------------- GET SINGLE -------------------
@router.get("/{official_id}", response_model=BarangayOfficialResponse)
def get_official(official_id: int, db: Session = Depends(get_db)):
    official = db.query(BarangayOfficialDB).filter(BarangayOfficialDB.id == official_id).first()
    if not official:
        raise HTTPException(status_code=404, detail="Official not found")
    return official

# ------------------- DELETE -------------------
@router.delete("/{official_id}")
def delete_official(official_id: int, db: Session = Depends(get_db)):
    official = db.query(BarangayOfficialDB).filter(BarangayOfficialDB.id == official_id).first()
    if not official:
        raise HTTPException(status_code=404, detail="Official not found")
    db.delete(official)
    db.commit()
    return {"message": "Official deleted successfully"}

# ------------------- GET LATEST -------------------
@router.get("/latest/")
def get_latest_official(db: Session = Depends(get_db)):
    return db.query(BarangayOfficialDB).order_by(BarangayOfficialDB.id.desc()).first()
