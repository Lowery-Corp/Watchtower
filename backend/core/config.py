from pydantic_settings import BaseSettings, SettingsConfigDict

class Settings(BaseSettings):
    database_url: str
    redis_url: str
    cookie_key: str
    auth_api_url: str
    frontend_url: str
    trusted_proxy_cidrs: str = "100.124.218.10/32"

    model_config = SettingsConfigDict(env_file=".env")

settings = Settings()
