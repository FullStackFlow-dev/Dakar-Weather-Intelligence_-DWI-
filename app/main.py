"""Point d'entrée de l'API DWI.

Lancer depuis la racine du dépôt :  uvicorn app.main:app --reload
N'importe pas app.core.config : l'API du tableau de bord ne demande ni .env ni base.
"""

from fastapi import FastAPI

from app.api.routes.dashboard import router as dashboard_router

app = FastAPI(
    title="Dakar Weather Intelligence API",
    version="0.1.0",
    description="API de DWI. Le tableau de bord est alimenté en direct par Open-Meteo en attendant le pipeline PostgreSQL.",
)
app.include_router(dashboard_router)


@app.get("/health", tags=["system"])
def health() -> dict[str, str]:
    return {"status": "ok"}
