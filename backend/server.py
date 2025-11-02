from fastapi import FastAPI, APIRouter, HTTPException, Depends, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict, EmailStr
from typing import List, Optional
import uuid
from datetime import datetime, timezone, timedelta
import jwt
from passlib.context import CryptContext
from enum import Enum

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Security
SECRET_KEY = os.environ.get('SECRET_KEY', 'your-secret-key-change-in-production')
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 480

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
security = HTTPBearer()

# Create the main app
app = FastAPI()
api_router = APIRouter(prefix="/api")

# Enums
class UserRole(str, Enum):
    SUPER_ADMIN = "super_admin"
    ADMIN = "admin"
    OPERATOR = "operator"
    AUDITOR = "auditor"

class ProtocolType(str, Enum):
    TCP = "TCP"
    UDP = "UDP"
    ICMP = "ICMP"
    HTTP = "HTTP"
    HTTPS = "HTTPS"
    FTP = "FTP"
    OTHER = "OTHER"

# Models
class User(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    username: str
    email: Optional[str] = None
    role: UserRole
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    is_active: bool = True

class UserCreate(BaseModel):
    username: str
    password: str
    email: Optional[str] = None
    role: UserRole = UserRole.OPERATOR

class UserLogin(BaseModel):
    username: str
    password: str

class Token(BaseModel):
    access_token: str
    token_type: str
    user: User

class IPDRRecord(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    subscriber_id: str
    subscriber_name: str
    session_id: str
    nas_identifier: str
    source_ip: str
    destination_ip: Optional[str] = None
    source_port: Optional[int] = None
    destination_port: Optional[int] = None
    translated_ip: Optional[str] = None
    translated_port: Optional[int] = None
    mac_address: Optional[str] = None
    protocol: ProtocolType
    session_start_time: datetime
    session_end_time: Optional[datetime] = None
    duration_seconds: Optional[int] = None
    bytes_uploaded: int = 0
    bytes_downloaded: int = 0
    total_bytes: int = 0
    authentication_status: str = "SUCCESS"
    location: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class IPDRRecordCreate(BaseModel):
    subscriber_id: str
    subscriber_name: str
    session_id: str
    nas_identifier: str
    source_ip: str
    destination_ip: Optional[str] = None
    source_port: Optional[int] = None
    destination_port: Optional[int] = None
    translated_ip: Optional[str] = None
    translated_port: Optional[int] = None
    mac_address: Optional[str] = None
    protocol: ProtocolType
    session_start_time: datetime
    session_end_time: Optional[datetime] = None
    duration_seconds: Optional[int] = None
    bytes_uploaded: int = 0
    bytes_downloaded: int = 0
    authentication_status: str = "SUCCESS"
    location: Optional[str] = None

class IPDRSearchFilter(BaseModel):
    subscriber_id: Optional[str] = None
    source_ip: Optional[str] = None
    start_date: Optional[datetime] = None
    end_date: Optional[datetime] = None
    protocol: Optional[ProtocolType] = None
    page: int = 1
    page_size: int = 50

class DashboardStats(BaseModel):
    total_records: int
    total_data_gb: float
    active_sessions: int
    unique_subscribers: int
    records_today: int

# Helper Functions
def verify_password(plain_password, hashed_password):
    return pwd_context.verify(plain_password, hashed_password)

def get_password_hash(password):
    return pwd_context.hash(password)

def create_access_token(data: dict):
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    try:
        token = credentials.credentials
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        username: str = payload.get("sub")
        if username is None:
            raise HTTPException(status_code=401, detail="Invalid authentication credentials")
        
        user = await db.users.find_one({"username": username}, {"_id": 0})
        if user is None:
            raise HTTPException(status_code=401, detail="User not found")
        
        return User(**user)
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token has expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")

def require_role(required_roles: List[UserRole]):
    async def role_checker(current_user: User = Depends(get_current_user)):
        if current_user.role not in required_roles:
            raise HTTPException(status_code=403, detail="Insufficient permissions")
        return current_user
    return role_checker

# Initialize super admin on startup
@app.on_event("startup")
async def startup_event():
    # Check if super admin exists
    admin_exists = await db.users.find_one({"username": "admin"})
    if not admin_exists:
        admin_user = User(
            username="admin",
            role=UserRole.SUPER_ADMIN,
            email="admin@sanghvi.com"
        )
        admin_dict = admin_user.model_dump()
        admin_dict['created_at'] = admin_dict['created_at'].isoformat()
        admin_dict['password_hash'] = get_password_hash("admin123")
        await db.users.insert_one(admin_dict)
        logger.info("Super admin created: username=admin, password=admin123")

# Authentication Routes
@api_router.post("/auth/login", response_model=Token)
async def login(user_login: UserLogin):
    user = await db.users.find_one({"username": user_login.username}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=401, detail="Invalid username or password")
    
    if not verify_password(user_login.password, user['password_hash']):
        raise HTTPException(status_code=401, detail="Invalid username or password")
    
    if not user.get('is_active', True):
        raise HTTPException(status_code=401, detail="User account is disabled")
    
    access_token = create_access_token(data={"sub": user['username']})
    user_obj = User(**user)
    
    return Token(access_token=access_token, token_type="bearer", user=user_obj)

@api_router.get("/auth/me", response_model=User)
async def get_me(current_user: User = Depends(get_current_user)):
    return current_user

# User Management Routes
@api_router.post("/users", response_model=User)
async def create_user(
    user_data: UserCreate,
    current_user: User = Depends(require_role([UserRole.SUPER_ADMIN, UserRole.ADMIN]))
):
    # Check if username already exists
    existing_user = await db.users.find_one({"username": user_data.username})
    if existing_user:
        raise HTTPException(status_code=400, detail="Username already exists")
    
    # Only super admin can create other admins
    if user_data.role in [UserRole.SUPER_ADMIN, UserRole.ADMIN] and current_user.role != UserRole.SUPER_ADMIN:
        raise HTTPException(status_code=403, detail="Only super admin can create admin users")
    
    new_user = User(
        username=user_data.username,
        email=user_data.email,
        role=user_data.role
    )
    
    user_dict = new_user.model_dump()
    user_dict['created_at'] = user_dict['created_at'].isoformat()
    user_dict['password_hash'] = get_password_hash(user_data.password)
    
    await db.users.insert_one(user_dict)
    return new_user

@api_router.get("/users", response_model=List[User])
async def get_users(
    current_user: User = Depends(require_role([UserRole.SUPER_ADMIN, UserRole.ADMIN]))
):
    users = await db.users.find({}, {"_id": 0, "password_hash": 0}).to_list(1000)
    for user in users:
        if isinstance(user['created_at'], str):
            user['created_at'] = datetime.fromisoformat(user['created_at'])
    return users

@api_router.delete("/users/{user_id}")
async def delete_user(
    user_id: str,
    current_user: User = Depends(require_role([UserRole.SUPER_ADMIN]))
):
    if user_id == current_user.id:
        raise HTTPException(status_code=400, detail="Cannot delete your own account")
    
    result = await db.users.delete_one({"id": user_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="User not found")
    
    return {"message": "User deleted successfully"}

# IPDR Records Routes
@api_router.post("/ipdr/records", response_model=IPDRRecord)
async def create_ipdr_record(
    record_data: IPDRRecordCreate,
    current_user: User = Depends(get_current_user)
):
    # Calculate total bytes
    total_bytes = record_data.bytes_uploaded + record_data.bytes_downloaded
    
    record = IPDRRecord(
        **record_data.model_dump(),
        total_bytes=total_bytes
    )
    
    record_dict = record.model_dump()
    record_dict['session_start_time'] = record_dict['session_start_time'].isoformat()
    if record_dict['session_end_time']:
        record_dict['session_end_time'] = record_dict['session_end_time'].isoformat()
    record_dict['created_at'] = record_dict['created_at'].isoformat()
    
    await db.ipdr_records.insert_one(record_dict)
    return record

@api_router.post("/ipdr/search", response_model=dict)
async def search_ipdr_records(
    search_filter: IPDRSearchFilter,
    current_user: User = Depends(get_current_user)
):
    query = {}
    
    if search_filter.subscriber_id:
        query['subscriber_id'] = {"$regex": search_filter.subscriber_id, "$options": "i"}
    
    if search_filter.source_ip:
        query['source_ip'] = {"$regex": search_filter.source_ip, "$options": "i"}
    
    if search_filter.protocol:
        query['protocol'] = search_filter.protocol
    
    if search_filter.start_date or search_filter.end_date:
        query['session_start_time'] = {}
        if search_filter.start_date:
            query['session_start_time']['$gte'] = search_filter.start_date.isoformat()
        if search_filter.end_date:
            query['session_start_time']['$lte'] = search_filter.end_date.isoformat()
    
    # Get total count
    total = await db.ipdr_records.count_documents(query)
    
    # Get paginated results
    skip = (search_filter.page - 1) * search_filter.page_size
    records = await db.ipdr_records.find(query, {"_id": 0}).sort("created_at", -1).skip(skip).limit(search_filter.page_size).to_list(search_filter.page_size)
    
    # Convert ISO strings back to datetime
    for record in records:
        if isinstance(record['session_start_time'], str):
            record['session_start_time'] = datetime.fromisoformat(record['session_start_time'])
        if record.get('session_end_time') and isinstance(record['session_end_time'], str):
            record['session_end_time'] = datetime.fromisoformat(record['session_end_time'])
        if isinstance(record['created_at'], str):
            record['created_at'] = datetime.fromisoformat(record['created_at'])
    
    return {
        "records": records,
        "total": total,
        "page": search_filter.page,
        "page_size": search_filter.page_size,
        "total_pages": (total + search_filter.page_size - 1) // search_filter.page_size
    }

@api_router.get("/ipdr/records/{record_id}", response_model=IPDRRecord)
async def get_ipdr_record(
    record_id: str,
    current_user: User = Depends(get_current_user)
):
    record = await db.ipdr_records.find_one({"id": record_id}, {"_id": 0})
    if not record:
        raise HTTPException(status_code=404, detail="Record not found")
    
    if isinstance(record['session_start_time'], str):
        record['session_start_time'] = datetime.fromisoformat(record['session_start_time'])
    if record.get('session_end_time') and isinstance(record['session_end_time'], str):
        record['session_end_time'] = datetime.fromisoformat(record['session_end_time'])
    if isinstance(record['created_at'], str):
        record['created_at'] = datetime.fromisoformat(record['created_at'])
    
    return IPDRRecord(**record)

# Dashboard Routes
@api_router.get("/dashboard/stats", response_model=DashboardStats)
async def get_dashboard_stats(
    current_user: User = Depends(get_current_user)
):
    total_records = await db.ipdr_records.count_documents({})
    
    # Calculate total data in GB
    pipeline = [
        {"$group": {"_id": None, "total_bytes": {"$sum": "$total_bytes"}}}
    ]
    result = await db.ipdr_records.aggregate(pipeline).to_list(1)
    total_bytes = result[0]['total_bytes'] if result else 0
    total_data_gb = round(total_bytes / (1024 ** 3), 2)
    
    # Active sessions (no end time)
    active_sessions = await db.ipdr_records.count_documents({"session_end_time": None})
    
    # Unique subscribers
    unique_subscribers = len(await db.ipdr_records.distinct("subscriber_id"))
    
    # Records today
    today_start = datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0)
    records_today = await db.ipdr_records.count_documents({
        "created_at": {"$gte": today_start.isoformat()}
    })
    
    return DashboardStats(
        total_records=total_records,
        total_data_gb=total_data_gb,
        active_sessions=active_sessions,
        unique_subscribers=unique_subscribers,
        records_today=records_today
    )

@api_router.get("/ipdr/export")
async def export_ipdr_records(
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    current_user: User = Depends(get_current_user)
):
    query = {}
    if start_date or end_date:
        query['session_start_time'] = {}
        if start_date:
            query['session_start_time']['$gte'] = start_date
        if end_date:
            query['session_start_time']['$lte'] = end_date
    
    records = await db.ipdr_records.find(query, {"_id": 0}).to_list(10000)
    return {"records": records, "count": len(records)}

@api_router.get("/ipdr/recent")
async def get_recent_records(
    limit: int = 50,
    current_user: User = Depends(get_current_user)
):
    """Get most recent IPDR records for live monitoring"""
    records = await db.ipdr_records.find({}, {"_id": 0}).sort("created_at", -1).limit(limit).to_list(limit)
    
    for record in records:
        if isinstance(record['session_start_time'], str):
            record['session_start_time'] = datetime.fromisoformat(record['session_start_time'])
        if record.get('session_end_time') and isinstance(record['session_end_time'], str):
            record['session_end_time'] = datetime.fromisoformat(record['session_end_time'])
        if isinstance(record['created_at'], str):
            record['created_at'] = datetime.fromisoformat(record['created_at'])
    
    return {"records": records, "count": len(records)}

@api_router.get("/netflow/status")
async def get_netflow_status(
    current_user: User = Depends(get_current_user)
):
    """Get NetFlow collector status"""
    import subprocess
    
    # Check if collector process is running
    try:
        result = subprocess.run(['pgrep', '-f', 'netflow_collector.py'], capture_output=True)
        collector_running = result.returncode == 0
        pid = result.stdout.decode().strip() if collector_running else None
    except:
        collector_running = False
        pid = None
    
    # Check if port is listening
    try:
        result = subprocess.run(['netstat', '-ulnp'], capture_output=True, text=True)
        port_listening = ':2055' in result.stdout
    except:
        port_listening = False
    
    # Get recent record count (last 5 minutes)
    five_min_ago = datetime.now(timezone.utc) - timedelta(minutes=5)
    recent_count = await db.ipdr_records.count_documents({
        "created_at": {"$gte": five_min_ago.isoformat()}
    })
    
    # Get total records
    total_records = await db.ipdr_records.count_documents({})
    
    return {
        "collector_running": collector_running,
        "collector_pid": pid,
        "port_listening": port_listening,
        "port": 2055,
        "records_last_5min": recent_count,
        "total_records": total_records,
        "status": "active" if (collector_running and port_listening) else "inactive"
    }

# Include router
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
