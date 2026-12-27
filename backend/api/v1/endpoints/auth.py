from fastapi import APIRouter, Response, Request, Depends, HTTPException, status
from httpx import HTTPStatusError, RequestError
from sqlalchemy.ext.asyncio import AsyncSession

from core.config import settings
from db.dependencies import get_session
from schemas.user import UserLogin, UserCreate, AuthorizedUser, LoginResponse
from repositories.auth import (
    blacklist_token,
    register_user
)
from repositories.user import login
from services.rate_limit import account_rate_key, consume_rate_limit, get_client_ip
from schemas.user import AuthorizedUser
from auth.dependencies import get_current_user

router = APIRouter(tags=["auth"])

@router.post("/login")
async def login_route(
    UserLogin: UserLogin,
    request: Request,
    response: Response,
) -> LoginResponse | dict[str, str | bool]:
    redis = request.app.state.redis
    client_ip = get_client_ip(request)
    try:
        ip_allowed = await consume_rate_limit(
            redis,
            f"security:login:ip:{client_ip}",
            limit=10,
            window_seconds=60,
        )
        account_allowed = await consume_rate_limit(
            redis,
            f"security:login:account:{account_rate_key(UserLogin.username)}",
            limit=10,
            window_seconds=900,
        )
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Authentication protection is unavailable",
        ) from exc
    if not ip_allowed or not account_allowed:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many login attempts",
            headers={"Retry-After": "60"},
        )

    try:
        login_data = await login(UserLogin)

        response.set_cookie(
            key=settings.cookie_key,
            value=str(login_data.get("token")),
            httponly=True,
            secure=True,      # True in production over HTTPS
            samesite="lax",    # often fine for same-site frontend/backend
            max_age=60 * 60,
            expires=60 * 60,
            path="/",
        )

        user_data = login_data.get("user")
        if not isinstance(user_data, LoginResponse):
            raise ValueError("Invalid user data type")
        user: LoginResponse = user_data

        return user
    except HTTPStatusError as exc:
        if exc.response.status_code == 401:
            response.status_code = status.HTTP_401_UNAUTHORIZED
            return {"ok": False, "message": "Invalid username or password"}
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Authentication service returned an invalid response",
        ) from exc
    except RequestError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Authentication service is unavailable",
        ) from exc
    except (AssertionError, AttributeError, KeyError, TypeError, ValueError) as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Authentication service returned an invalid response",
        ) from exc


@router.get("/me")
async def read_me_route(
    current_user: AuthorizedUser = Depends(get_current_user),
) -> dict[str, str]:
    return {"username": current_user.username}


@router.post("/logout")
async def logout_route(response: Response, request: Request) -> dict[str, bool]:
    token = request.cookies.get(settings.cookie_key)

    if token and not await blacklist_token(token):
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Authentication service could not revoke the session",
        )

    response.delete_cookie(
        key=settings.cookie_key,
        httponly=True,
        secure=True,
        samesite="lax",
        path="/",
    )
    return {"ok": True}


@router.post("/register")
async def register_route(
    new_user: UserCreate,
    session: AsyncSession = Depends(get_session),
) -> dict[str, bool | str]:
    user_created = await register_user(
        email=new_user.username,
        password=new_user.password,
    )

    if user_created.get("ok") is not True:
        return {"ok": False, "message": user_created.get("error", "User creation failed")}

    return {"ok": True, "message": "User created successfully"}

