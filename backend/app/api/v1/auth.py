from typing import Any, Dict, List, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, EmailStr
from sqlalchemy.orm import Session

from app.core.security import (
    create_access_token,
    create_refresh_token,
    decode_token,
    get_current_user_payload,
    hash_password,
    require_roles,
    verify_password,
)
from app.data.db import get_db
from app.data.models import User
from app.domain.rbac import ADMIN_ONLY

router = APIRouter(tags=["auth"])


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class RefreshRequest(BaseModel):
    refresh_token: str


class UserCreate(BaseModel):
    email: EmailStr
    full_name: str
    password: str
    role: str = "city_admin"
    city_id: Optional[UUID] = None


class UserUpdate(BaseModel):
    role: Optional[str] = None
    is_active: Optional[bool] = None
    city_id: Optional[UUID] = None


@router.post("/auth/login")
def login(req: LoginRequest, db: Session = Depends(get_db)) -> Dict[str, Any]:
    user = db.query(User).filter(User.email == req.email).first()
    if not user or not verify_password(req.password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password")
    if not user.is_active:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="User account is disabled")

    claims = {"sub": str(user.id), "email": user.email, "role": user.role, "full_name": user.full_name}
    return {
        "access_token": create_access_token(claims),
        "refresh_token": create_refresh_token(claims),
        "token_type": "bearer",
        "user": {
            "id": str(user.id),
            "email": user.email,
            "full_name": user.full_name,
            "role": user.role,
            "city_id": str(user.city_id) if user.city_id else None,
        },
    }


@router.post("/auth/refresh")
def refresh_token(req: RefreshRequest) -> Dict[str, str]:
    payload = decode_token(req.refresh_token)
    if payload.get("type") != "refresh":
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid refresh token")
    claims = {"sub": payload["sub"], "email": payload["email"], "role": payload["role"], "full_name": payload.get("full_name", "")}
    return {"access_token": create_access_token(claims), "token_type": "bearer"}


@router.get("/auth/me")
def me(payload: Dict[str, Any] = Depends(get_current_user_payload)) -> Dict[str, Any]:
    return payload


@router.get("/users")
def list_users(
    db: Session = Depends(get_db),
    _: Dict[str, Any] = Depends(require_roles(ADMIN_ONLY)),
) -> List[Dict[str, Any]]:
    users = db.query(User).all()
    return [
        {
            "id": str(u.id),
            "email": u.email,
            "full_name": u.full_name,
            "role": u.role,
            "city_id": str(u.city_id) if u.city_id else None,
            "is_active": u.is_active,
        }
        for u in users
    ]


@router.post("/users", status_code=201)
def create_user(
    req: UserCreate,
    db: Session = Depends(get_db),
    _: Dict[str, Any] = Depends(require_roles(ADMIN_ONLY)),
) -> Dict[str, Any]:
    if db.query(User).filter(User.email == req.email).first():
        raise HTTPException(status_code=400, detail="Email already registered")
    user = User(
        email=req.email,
        full_name=req.full_name,
        password_hash=hash_password(req.password),
        role=req.role,
        city_id=req.city_id,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return {"id": str(user.id), "email": user.email, "role": user.role}


@router.patch("/users/{user_id}")
def update_user(
    user_id: UUID,
    req: UserUpdate,
    db: Session = Depends(get_db),
    _: Dict[str, Any] = Depends(require_roles(ADMIN_ONLY)),
) -> Dict[str, Any]:
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    if req.role is not None:
        user.role = req.role
    if req.is_active is not None:
        user.is_active = req.is_active
    if req.city_id is not None:
        user.city_id = req.city_id
    db.commit()
    return {"id": str(user.id), "role": user.role, "is_active": user.is_active}
