from fastapi import Header, HTTPException, status

from repositories.api_keys import authenticate_api_key
from schemas.user import AuthorizedUser


async def get_current_api_key_user(
    api_key: str | None = Header(default=None, alias="X-API-Key"),
) -> AuthorizedUser:
    record = authenticate_api_key(api_key)
    if record is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid API key",
        )
    return AuthorizedUser(id=record["user_id"], username="", is_admin=False)
