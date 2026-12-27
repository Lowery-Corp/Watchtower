from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Response, status

from auth.dependencies import get_current_user
from repositories.api_keys import create_api_key, list_api_keys, revoke_api_key
from schemas.api_keys import ApiKeyCreate, ApiKeyCreated, ApiKeyMetadata
from schemas.user import AuthorizedUser

router = APIRouter()


def metadata(record: dict) -> ApiKeyMetadata:
    return ApiKeyMetadata.model_validate(record)


@router.post("", response_model=ApiKeyCreated, status_code=status.HTTP_201_CREATED)
async def create_key(
    body: ApiKeyCreate,
    response: Response,
    current_user: AuthorizedUser = Depends(get_current_user),
) -> ApiKeyCreated:
    record, value = await create_api_key(
        user_id=current_user.id, name=body.name, expires_at=body.expires_at
    )
    response.headers["Cache-Control"] = "no-store"
    return ApiKeyCreated(key=value, **metadata(record).model_dump())


@router.get("", response_model=list[ApiKeyMetadata])
async def get_keys(
    current_user: AuthorizedUser = Depends(get_current_user),
) -> list[ApiKeyMetadata]:
    return [metadata(record) for record in await list_api_keys(user_id=current_user.id)]


@router.delete("/{key_id}", response_model=ApiKeyMetadata)
async def revoke_key(
    key_id: UUID,
    current_user: AuthorizedUser = Depends(get_current_user),
) -> ApiKeyMetadata:
    record = await revoke_api_key(user_id=current_user.id, key_id=key_id)
    if record is None:
        raise HTTPException(status_code=404, detail="API key not found")
    return metadata(record)
