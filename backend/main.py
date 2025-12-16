from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import random
from routes import users, document_requests, notifications, templates, barangay_officials, admin, bhw
from database import Base, engine
from seed_admins import seed_admins

# ---------------------------
# Database initialization
# ---------------------------
Base.metadata.create_all(bind=engine)

# ---------------------------
# FastAPI app setup
# ---------------------------
app = FastAPI(
    title="EC2 FastAPI Backend",
    description="Backend for Ionic app with PostgreSQL + EC2",
    version="1.0.0"
)
app.router.redirect_slashes = True

# ---------------------------
# CORS configuration
# ---------------------------
origins = [
    "http://localhost:8100",      # Ionic local dev
    "http://localhost:8101",      # Alternative local port
    "capacitor://localhost",      # Mobile app (Capacitor)
    "http://3.26.113.125",       # EC2 public IP (HTTP)
    "http://3.26.113.125:8100",  # EC2 frontend (if served separately)
    "https://3.26.113.125",
    "http://localhost",          # ✅ sometimes needed for Android webview
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,      # ✅ No wildcard
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
class OTPRequest(BaseModel):
    phone: str  # expects +639XXXXXXXXX format

# ---------------------------
# Root endpoints
# ---------------------------
@app.get("/")
def read_root():
    return {"message": "Hello from EC2 with PostgreSQL!"}

@app.get("/ping")
def ping():
    return {"message": "Backend is alive!"}

# ---------------------------
# Routers
# ---------------------------
app.include_router(users.router)
app.include_router(document_requests.router)
app.include_router(notifications.router)
app.include_router(secretary.router)
app.include_router(templates.router)
app.include_router(profile_updates.router)
app.include_router(barangay_officials.router)
app.include_router(admin.router)
app.include_router(bhw.router)

# ---------------------------
# Startup event
# ---------------------------
@app.on_event("startup")
def startup_tasks():
    """Tasks that run when the backend starts."""
    seed_admins()
    print("✅ Startup complete — routes loaded:")
    for route in app.routes:
        if hasattr(route, "methods"):
            print(f"  {route.path} → {list(route.methods)}")

    print("🚀 Backend running and CORS configured for localhost + EC2")
