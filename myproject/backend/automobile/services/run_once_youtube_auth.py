# run_once_youtube_auth.py
from google_auth_oauthlib.flow import InstalledAppFlow
import json
from pathlib import Path


BASE_DIR = Path(__file__).resolve().parents[2]


def _find_client_secret_file() -> Path:
    preferred = [
        BASE_DIR / "client_secret.json",
        BASE_DIR / "client_secret.js",
    ]
    for path in preferred:
        if path.exists():
            return path
    matches = sorted(
        list(BASE_DIR.rglob("client_secret.json")) + list(BASE_DIR.rglob("client_secret*.json")) + list(BASE_DIR.rglob("client_secret*.js"))
    )
    if matches:
        return matches[0]
    raise FileNotFoundError("No client_secret.json/client_secret.js found under backend/")


flow = InstalledAppFlow.from_client_secrets_file(
    str(_find_client_secret_file()),
    scopes=["https://www.googleapis.com/auth/youtube.upload"]
)
creds = flow.run_local_server(port=0)

token_data = {
    "token": creds.token,
    "refresh_token": creds.refresh_token,
    "token_uri": creds.token_uri,
    "client_id": creds.client_id,
    "client_secret": creds.client_secret,
    "scopes": list(creds.scopes),
}

token_path = BASE_DIR / "token.js"
with open(token_path, "w", encoding="utf-8") as f:
    f.write("module.exports = ")
    json.dump(token_data, f, indent=2)
    f.write(";\n")

print(f"Token saved to {token_path}")
