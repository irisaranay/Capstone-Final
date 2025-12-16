from fastapi import APIRouter, Depends, HTTPException, Body
from sqlalchemy.orm import Session
from typing import List
from datetime import datetime

from database import get_db
from models import DocumentTextTemplateDB  # your template model
from schemas import TemplateCreate, TemplateUpdate, TemplateResponse

router = APIRouter(prefix="/templates", tags=["templates"])

# Create Template
@router.post("/", response_model=TemplateResponse)
def create_template(payload: TemplateCreate, db: Session = Depends(get_db)):
    template = DocumentTextTemplateDB(
        title=payload.title.strip(),
        content=payload.content.strip(),
        user_id=payload.user_id,
        documentType=payload.document_type,
        created_at=datetime.utcnow()
    )
    db.add(template)
    db.commit()
    db.refresh(template)
    return template

# Update Template
@router.put("/{template_id}", response_model=TemplateResponse)
def update_template(template_id: int, payload: TemplateUpdate, db: Session = Depends(get_db)):
    template = db.query(DocumentTextTemplateDB).filter(DocumentTextTemplateDB.id==template_id).first()
    if not template:
        raise HTTPException(status_code=404, detail="Template not found")

    if payload.title is not None:
        template.title = payload.title.strip()
    if payload.content is not None:
        template.content = payload.content.strip()
    if payload.documentType is not None:
    template.documentType = payload.documentType

    template.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(template)
    return template

# Get all templates
@router.get("/templates/")
def get_templates(documentType: str | None = None, db: Session = Depends(get_db)):
    query = db.query(DocumentTextTemplateDB)
    if documentType:
        query = query.filter(DocumentTextTemplateDB.documentType == documentType)
    templates = query.all()
    return templates

# Get single template
@router.get("/{template_id}", response_model=TemplateResponse)
def get_template(template_id: int, db: Session = Depends(get_db)):
    template = db.query(DocumentTextTemplateDB).filter(DocumentTextTemplateDB.id==template_id).first()
    if not template:
        raise HTTPException(status_code=404, detail="Template not found")
    return template

# Delete template
@router.delete("/{template_id}")
def delete_template(template_id: int, db: Session = Depends(get_db)):
    template = db.query(DocumentTextTemplateDB).filter(DocumentTextTemplateDB.id==template_id).first()
    if not template:
        raise HTTPException(status_code=404, detail="Template not found")
    db.delete(template)
    db.commit()
    return {"message": "Template deleted successfully"}

@router.get("/templates/by-type/{documentType}")
def get_template_by_documentType(documentType: str, db: Session = Depends(get_db)):
    template = (
        db.query(DocumentTextTemplateDB)
        .filter(DocumentTextTemplateDB.documentType == documentType)
        .order_by(DocumentTextTemplateDB.id.desc())
        .first()
    )
    return template
