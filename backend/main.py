from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.api import endpoints
from app.api import user_management
from app.api import role_management
from app.api import permission_management
from app.middleware.logging_middleware import LoggingMiddleware
from app.middleware.permission_middleware import PermissionMiddleware
from app.core.logger import app_logger
from dotenv import load_dotenv
import os

# Get the absolute path to the .env file
env_path = os.path.join(os.path.dirname(__file__), '.env')
load_dotenv(env_path)

app = FastAPI()

# Thêm middlewares
app.add_middleware(LoggingMiddleware)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["x-session-id"],
)

app.include_router(endpoints.router)
app.include_router(user_management.router)
app.include_router(role_management.router)
app.include_router(permission_management.router)

if __name__ == "__main__":
    import uvicorn
    app_logger.info("Starting eTax Portal Backend Server")
    uvicorn.run(app, host="0.0.0.0", port=8000) 