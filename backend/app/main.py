from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from app.api import router
from app.config import get_settings
from app.database import engine
from app.domain import DuplicateEmail, EmployeeNotFound

app = FastAPI(title="People Employee API", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=get_settings().cors_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST", "PATCH", "DELETE"],
    allow_headers=["Content-Type"],
)
app.include_router(router)


@app.exception_handler(EmployeeNotFound)
async def employee_not_found(request: Request, exc: EmployeeNotFound):
    return JSONResponse(status_code=404, content={"detail": "Employee not found."})


@app.exception_handler(DuplicateEmail)
async def duplicate_email(request: Request, exc: DuplicateEmail):
    return JSONResponse(
        status_code=409, content={"detail": "An employee with this email already exists."}
    )


@app.get("/api/health", tags=["Health"])
def health():
    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))
        return {"status": "ok"}
    except SQLAlchemyError:
        return JSONResponse(status_code=503, content={"detail": "Database unavailable."})