from firebase_admin import initialize_app
from firebase_functions import https_fn

from pipeline import run_scan

initialize_app()


@https_fn.on_call(region="europe-west1")
def hello(request: https_fn.CallableRequest) -> dict[str, str]:
    return {"message": "hello from Job Radar"}


@https_fn.on_call(region="europe-west1")
def run_scan_now(request: https_fn.CallableRequest) -> dict[str, int]:
    if request.auth is None:
        raise https_fn.HttpsError(
            https_fn.FunctionsErrorCode.UNAUTHENTICATED,
            "Authentication is required.",
        )

    result = run_scan(request.auth.uid, "manual")
    return {"gathered": result["gathered"], "new": result["new"]}
