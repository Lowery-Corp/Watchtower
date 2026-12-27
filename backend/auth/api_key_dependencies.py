from fastapi import Header, HTTPException, Request, status

from repositories.api_keys import authenticate_api_key
from schemas.user import AuthorizedUser
from services.rate_limit import consume_rate_limit, get_client_ip


async def get_current_api_key_user(
    request: Request,
    api_key: str | None = Header(default=None, alias="X-API-Key"),
) -> AuthorizedUser:
    redis = request.app.state.redis
    client_ip = get_client_ip(request)
    try:
        allowed = await consume_rate_limit(
            redis,
            f"security:api-key:ip:{client_ip}",
            limit=120,
            window_seconds=60,
        )
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Authentication protection is unavailable",
        ) from exc
    if not allowed:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many API requests",
            headers={"Retry-After": "60"},
        )

    record = await authenticate_api_key(api_key)
    if record is None:
        try:
            invalid_allowed = await consume_rate_limit(
                redis,
                f"security:api-key:invalid:{client_ip}",
                limit=20,
                window_seconds=60,
            )
        except Exception as exc:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Authentication protection is unavailable",
            ) from exc
        if not invalid_allowed:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Too many invalid API-key attempts",
                headers={"Retry-After": "60"},
            )
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid API key",
        )
    return AuthorizedUser(id=record["user_id"], username="", is_admin=False)
