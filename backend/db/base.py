from sqlalchemy.orm import DeclarativeBase
from sqlalchemy import MetaData

metadata = MetaData(schema="app")

class Base(DeclarativeBase):
    metadata = metadata

from models import (
    login_log,
    monitoring,
    api_key,
)# noqa: F401
