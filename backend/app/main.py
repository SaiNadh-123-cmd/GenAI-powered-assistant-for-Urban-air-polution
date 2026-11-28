"""FastAPI application entrypoint with security middleware, CORS, and safe error handling."""

from fastapi import FastAPI, HTTPException, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.routes import rate_limit_exception_handler
from app.api.routes import router as api_router
from app.core.config import get_settings
from app.core.security import PromptInjectionError, SecurityHeadersMiddleware


def create_app() -> FastAPI:
    """Construct and configure the VayuMitra FastAPI application."""
    settings = get_settings()

    app = FastAPI(
        title=settings.app_name,
        version=settings.app_version,
        docs_url="/docs",
        redoc_url=None,
    )

    # Strict CORS (configurable origins, never wildcard * with credentials)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=False,
        allow_methods=["GET", "POST", "OPTIONS"],
        allow_headers=["Content-Type", "Accept"],
    )
    app.add_middleware(SecurityHeadersMiddleware)

    app.add_exception_handler(HTTPException, rate_limit_exception_handler)  # type: ignore[arg-type]

    @app.exception_handler(PromptInjectionError)
    async def handle_injection_error(
        _request: Request, exc: PromptInjectionError
    ) -> JSONResponse:
        return JSONResponse(
            status_code=status.HTTP_400_BAD_REQUEST,
            content={
                "error": "invalid_input",
                "detail": str(exc),
                "code": "PROMPT_INJECTION_BLOCKED",
            },
        )

    @app.exception_handler(RequestValidationError)
    async def handle_validation_error(
        _request: Request, exc: RequestValidationError
    ) -> JSONResponse:
        first_msg = "Invalid request parameters."
        errors = exc.errors()
        if errors:
            first_msg = str(errors[0].get("msg", first_msg))
        return JSONResponse(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            content={
                "error": "validation_error",
                "detail": first_msg,
                "code": "VALIDATION_FAILED",
            },
        )

    @app.exception_handler(Exception)
    async def handle_unexpected_error(_request: Request, _exc: Exception) -> JSONResponse:
        return JSONResponse(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            content={
                "error": "internal_error",
                "detail": "An unexpected server error occurred. Please try again shortly.",
                "code": "INTERNAL_SERVER_ERROR",
            },
        )

    @app.get("/health", tags=["system"])
    async def health_check() -> dict[str, object]:
        """Lightweight liveness check without exposing secret configuration."""
        return {
            "status": "ok",
            "service": "vayumitra",
            "version": settings.app_version,
            "gemini_configured": settings.has_gemini_key,
        }

    app.include_router(api_router)
    return app


app = create_app()
