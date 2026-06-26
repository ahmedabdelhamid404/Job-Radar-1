from firebase_admin import initialize_app
from firebase_functions import https_fn

initialize_app()


@https_fn.on_call(region="europe-west1")
def hello(request: https_fn.CallableRequest) -> dict[str, str]:
    return {"message": "hello from Job Radar"}
