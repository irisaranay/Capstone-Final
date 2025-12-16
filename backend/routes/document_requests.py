from fastapi import APIRouter, Depends, HTTPException, status, Body, Query
from sqlalchemy.orm import Session, joinedload
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy import func
from typing import Optional, List
from datetime import datetime, timedelta
import traceback
import json

from database import get_db
from models import DocumentRequestDB, UserDB, NotificationDB
from schemas import (
    DocumentRequest, DocumentRequestUpdate, DocumentRequestResponse,
    UserInfoResponse, StatusUpdate
)
from sms_service import send_sms

# ---------------- Document Prices ----------------
DOCUMENT_PRICES = {
    "Business Clearance": 280,
    "Barangay Certification": 0,
    "Barangay Clearance": 80,
    "Construction Clearance": 1030,
    "Fencing Clearance": 330,
    "Certificate of Residency": 0,   # update kung naa price
    "Certificate of Indigency": 0,
    "Water Installation Clearance" : 80,
    "Electrical Installation Clearance" : 80         # update kung naa price
}

router = APIRouter(prefix="/document-requests", tags=["document-requests"])

# ---------------- Helper Functions ----------------
def normalize_contact(contact: Optional[str]) -> str:
    contact = (contact or "").replace(" ", "").replace("-", "").strip()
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


def safe_user_response(user: Optional[UserDB]) -> Optional[UserInfoResponse]:
    if not user:
        return None
    return UserInfoResponse(
        firstName=user.first_name or "",
        middleName=user.middle_name,
        lastName=user.last_name or "",
        photo=user.photo,
        purok=user.purok,
        gender=user.gender
    )


def document_request_response(db_request: DocumentRequestDB) -> DocumentRequestResponse:
    return DocumentRequestResponse(
        id=db_request.id,
        documentType=db_request.document_type or "Unknown",
        purpose=db_request.purpose or "",
        copies=db_request.copies or 1,
        requirements=db_request.requirements or "",
        authorizationPhoto=db_request.authorization_photo or None,
        contact=db_request.contact or "",
        notes=db_request.notes or "",
        status=db_request.status or "Pending",
        action=db_request.action or "Review",
        user_id=db_request.user_id,
        pickup_date=db_request.pickup_date,
        created_at=db_request.created_at,
        updated_at=db_request.updated_at,
        user=safe_user_response(getattr(db_request, "user", None)),
        extra=db_request.extra if db_request.extra else {}
    )


def get_request_by_id(db: Session, request_id: int, include_deleted: bool = False) -> DocumentRequestDB:
    query = db.query(DocumentRequestDB).options(joinedload(DocumentRequestDB.user)).filter(DocumentRequestDB.id == request_id)
    if not include_deleted:
        query = query.filter(DocumentRequestDB.is_deleted == False)
    db_request = query.first()
    if not db_request:
        raise HTTPException(status_code=404, detail="Request not found")
    return db_request


def _call_send_sms(phone: str, message: str) -> dict:
    """Wrapper around send_sms that normalizes phone, calls send_sms and returns dict result.
    Always returns a dict. Never raises.
    """
    try:
        formatted = normalize_contact(phone)
    except Exception as e:
        return {"error": f"normalize_error: {str(e)}", "phone": phone}

    try:
        result = send_sms(formatted, message)
        # normalize common return types: if send_sms returns falsy or non-dict, convert
        if not result:
            return {"error": "send_sms returned falsy value", "raw": result}
        if isinstance(result, dict):
            return result
        # if it's a string or other, attempt to parse
        try:
            return json.loads(result)
        except Exception:
            return {"result": str(result)}
    except Exception as e:
        return {"error": str(e)}


def create_notification(
    db: Session,
    user_id: int,
    title: str,
    message: str,
    type: str = "",
    send_sms_flag: bool = False,
    phone: Optional[str] = None
):
    """
    Create a notification in the database and optionally send SMS.
    Raises HTTPException if SMS sending fails.
    """
    try:
        notif = NotificationDB(
            user_id=user_id,
            title=title.strip(),
            message=message.strip(),
            type=type.strip(),
            is_read=False,
            created_at=datetime.utcnow()
        )
        db.add(notif)
        db.commit()
        db.refresh(notif)

        # Send SMS if requested
        if send_sms_flag and phone and phone.strip():
            sms_result = _call_send_sms(phone, message)
            if sms_result.get("error"):
                # Log clearly and raise exception so you know during testing
                print(f"⚠️ Failed to send SMS to {phone}: {sms_result}")
                raise HTTPException(
                    status_code=500,
                    detail=f"Failed to send SMS to {phone}: {sms_result}"
                )
            else:
                print(f"📩 SMS sent to {phone}: {sms_result}")

        return notif

    except HTTPException:
        raise  # re-raise SMS errors
    except Exception:
        db.rollback()
        traceback.print_exc()
        raise HTTPException(status_code=500, detail="Failed to create notification")


def expire_old_requests(db: Session):
    six_months_ago = datetime.utcnow() - timedelta(days=180)
    old_requests = db.query(DocumentRequestDB).filter(
        DocumentRequestDB.created_at <= six_months_ago,
        DocumentRequestDB.status.notin_(['Completed', 'Cancelled']),
        DocumentRequestDB.is_deleted == False
    ).all()
    for req in old_requests:
        req.status = 'Cancelled'
        req.notes = 'Automatically expired after 6 months'
        req.is_deleted = True
        req.deleted_at = datetime.utcnow()
        db.commit()
        # Notify user and send SMS for expiry
        create_notification(
            db,
            req.user_id,
            'Request Expired',
            f'Your {req.document_type} request has expired after 6 months.',
            type='cancel',
            send_sms_flag=True,
            phone=req.contact
        )


# ---------------- Document Request CRUD ----------------
@router.post("/", response_model=DocumentRequestResponse, status_code=status.HTTP_201_CREATED)
def create_request(request: DocumentRequest, db: Session = Depends(get_db)):
    try:
        # Normalize contact number
        contact = normalize_contact(request.contact)

        # Check if user exists and approved
        user = db.query(UserDB).filter(
            UserDB.contact == contact,
            func.lower(UserDB.status) == 'approved'
        ).first()
        if not user:
            raise HTTPException(
                status_code=400,
                detail=f"User with contact '{contact}' not found or not approved."
            )

        # Safely get user's authorization photo if request doesn't provide one
        authorization_photo = request.authorizationPhoto

        # Create document request
        db_request = DocumentRequestDB(
            document_type=(request.documentType or 'Unknown').strip(),
            purpose=(request.purpose or '').strip(),
            copies=request.copies or 1,
            requirements=(request.requirements or '').strip() if request.requirements else '',
            authorization_photo=authorization_photo,
            contact=contact,
            notes=(request.notes or '').strip() if request.notes else '',
            status='Pending',
            action='Review',
            user_id=user.id,
            is_deleted=False,
            created_at=datetime.utcnow(),
            extra=request.extra if isinstance(request.extra, dict) else {},
        )

        db.add(db_request)
        db.commit()
        db.refresh(db_request)

        # Notify the user (send SMS confirmation)
        create_notification(
            db,
            user.id,
            'Document Request Submitted',
            f'Your request for {db_request.document_type} has been submitted and is now under review.',
            type='user_request',
            send_sms_flag=False,
            phone=contact
        )

        # Notify staff (no SMS)
        staff_users = db.query(UserDB).filter(
            func.lower(UserDB.role).in_(['secretary', 'captain'])
        ).all()

        for staff in staff_users:
            create_notification(
                db,
                staff.id,
                'New Document Request Received',
                f'A new {db_request.document_type} request was submitted by {user.first_name} {user.last_name}.',
                type='staff_action'
            )

        return document_request_response(db_request)

    except HTTPException:
        raise
    except Exception:
        db.rollback()
        traceback.print_exc()
        raise HTTPException(status_code=500, detail='Failed to create document request')


@router.get("/", response_model=List[DocumentRequestResponse])
def get_requests(
    contact: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    include_deleted: bool = Query(False, description='Include soft-deleted requests'),
    db: Session = Depends(get_db)
):
    try:
        query = db.query(DocumentRequestDB).options(joinedload(DocumentRequestDB.user))
        if not include_deleted:
            query = query.filter(DocumentRequestDB.is_deleted == False)

        if contact:
            normalized_contact = normalize_contact(contact)
            query = query.filter(DocumentRequestDB.contact == normalized_contact)

        if status:
            query = query.filter(func.lower(DocumentRequestDB.status) == status.strip().lower())

        requests = query.order_by(DocumentRequestDB.created_at.desc()).all()

        results = []
        for r in requests:
            try:
                resp = document_request_response(r)
                results.append(resp)
            except Exception as e:
                # instead of just printing, raise
                raise HTTPException(status_code=500, detail=f"Serialization error: {str(e)}")

        return results

    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# ---------------- Status Updates ----------------
def build_status_message(
    status: str,
    full_name: str,
    document_type: str,
    price: int = 0,
    base_price: int = 0,
    copies: int = 1,
    notes: Optional[str] = None
) -> str:
    """Build user-friendly status message, including notes if provided."""
    match status:
        case 'Approved':
            return f'Hi {full_name}, your {document_type} request has been approved by Barangay Tilhaong Office.'

        case 'For Pickup':
            return (
                f'Hi {full_name}, your {document_type} is ready for pickup at Brgy Tilhaong. '
                f'Amount: PHP {price}. Bring a valid ID. If someone else will claim it, '
                f'they must bring your authorization letter. Thank you.'
            )

        case 'Completed':
            return f'Hi {full_name}, your {document_type} request has been completed. Thank you!'

        case 'Pending':
            return f'Hi {full_name}, your {document_type} request is now under review.'
        
        case 'Rejected':
            return (
                f'Hi {full_name}, your {document_type} request has been rejected. '
                f'Reason: {notes or "No reason provided"}'
            )

        case _:
            return f"Hi {full_name}, status of your {document_type} request is now '{status}'. Notes: {notes or 'None'}"

@router.post('/status', response_model=DocumentRequestResponse)
def update_request_status(
    payload: StatusUpdate = Body(...),
    performed_by_id: int = Body(...),
    db: Session = Depends(get_db)
):
    db_request = get_request_by_id(db, payload.id)

    # ---------------- Validate staff user ----------------
    if performed_by_id == 0:
        staff_user = None  # skip staff validation — normal user action
    else:
        staff_user = db.query(UserDB).filter(UserDB.id == performed_by_id).first()
        if not staff_user:
            raise HTTPException(status_code=400, detail='Invalid staff user ID.')

        if staff_user.role.lower() not in ['secretary', 'captain']:
            raise HTTPException(
                status_code=403,
                detail='You are not authorized to update document request status.'
            )

    # ---------------- Status Validation ----------------
    if payload.status == 'For Pickup' and db_request.status not in ['Approved', 'For Print']:
        raise HTTPException(
            status_code=400,
            detail="Request must be approved or printed before marking as 'For Pickup'."
        )

    if payload.status == 'Completed' and db_request.status != 'For Pickup':
        raise HTTPException(
            status_code=400,
            detail="Request must be 'For Pickup' before marking as 'Completed'."
        )

    # ---------------- Status Handling ----------------
    match payload.status:

        case 'Approved' | 'For Print' | 'Completed':
            db_request.status = payload.status
            db_request.action = payload.action or 'Review'
            db_request.notes = ''

        case 'For Pickup':
            db_request.status = 'For Pickup'
            db_request.action = payload.action or 'Ready for Pickup'
            db_request.notes = ''
            db_request.pickup_date = datetime.utcnow()

        case 'Pending':
            db_request.status = 'Pending'
            db_request.action = payload.action or 'Review'
            db_request.notes = ''
        
        case 'Rejected':
            if db_request.document_type != "Barangay Clearance":
                raise HTTPException(
                    status_code=400,
                    detail="Rejection is only allowed for Barangay Clearance requests."
                )
            if not payload.notes:
                raise HTTPException(
                    status_code=400,
                    detail="Notes are required when rejecting a Barangay Clearance request."
                )
            db_request.status = 'Rejected'
            db_request.action = payload.action or 'Rejected'
            db_request.notes = payload.notes


        case _:
            raise HTTPException(status_code=400, detail=f'Invalid status: {payload.status}')

    # ---------------- Update DB ----------------
    db_request.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(db_request)

    # ---------------- Send Notification ----------------
    full_name = f"{db_request.user.first_name} {db_request.user.last_name}".strip()
    base_price = DOCUMENT_PRICES.get(db_request.document_type, 0)
    copies = db_request.copies or 1
    total_price = base_price * copies

    message_for_user = build_status_message(
        payload.status,
        full_name,
        db_request.document_type,
        total_price,
        base_price,
        copies,
        notes=db_request.notes
    )

    send_sms_flag = payload.status in ['For Pickup', 'Completed', 'Rejected']

    # Notify user with notes included
    create_notification(
        db,
        db_request.user_id,
        f'Request {payload.status}',
        message_for_user,
        type='status_update',
        send_sms_flag=send_sms_flag,
        phone=db_request.contact
    )

    # Notify staff (no SMS)
    if staff_user:
        create_notification(
            db,
            performed_by_id,
            f'Request {db_request.status} Updated',
            f'You updated {db_request.document_type} request for {full_name}.',
            type='staff_action'
        )

    return document_request_response(db_request)


@router.delete("/{request_id}", status_code=status.HTTP_200_OK)
def cancel_request(request_id: int, db: Session = Depends(get_db)):
    """
    Soft cancel a document request by marking status as 'Cancelled'.
    Does NOT delete the row or set is_deleted/deleted_at.
    """
    try:
        db_request = get_request_by_id(db, request_id)

        # Update status
        db_request.status = "Cancelled"
        db_request.notes = ""
        db_request.action = "Cancelled"
        db_request.updated_at = datetime.utcnow()

        db.commit()
        db.refresh(db_request)

        # Notify user (no SMS)
        create_notification(
            db,
            db_request.user_id,
            "Request Cancelled",
            f"Your request for {db_request.document_type} has been cancelled.",
            type="cancel",
            send_sms_flag=False,
            phone=db_request.contact
        )

        return {"message": f"Request {request_id} has been marked as Cancelled"}

    except HTTPException:
        raise
    except SQLAlchemyError:
        db.rollback()
        traceback.print_exc()
        raise HTTPException(status_code=500, detail="Database error occurred")
    except Exception as e:
        db.rollback()
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"Unexpected error: {str(e)}")