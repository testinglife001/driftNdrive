import argparse
import json
from pathlib import Path

from google.auth.transport.requests import Request
from google.oauth2.credentials import Credentials
from google_auth_oauthlib.flow import InstalledAppFlow


SCOPES = [
    "https://www.googleapis.com/auth/youtube.upload",
    "https://www.googleapis.com/auth/youtube.force-ssl",
]


def get_credentials(client_secret_file: Path, token_file: Path):
    creds = None

    if token_file.exists():
        try:
            creds = Credentials.from_authorized_user_file(token_file, SCOPES)
        except Exception as exc:
            print(f"Could not load {token_file}: {exc}. Re-authenticating.")

    if creds and creds.valid:
        return creds

    if creds and creds.expired and creds.refresh_token:
        try:
            creds.refresh(Request())
        except Exception as exc:
            print(f"Could not refresh {token_file}: {exc}. Re-authenticating.")
            creds = None

    if not creds:
        if not client_secret_file.exists():
            raise FileNotFoundError(f"{client_secret_file} not found")

        print(f"Opening Google OAuth flow using {client_secret_file.name}")
        flow = InstalledAppFlow.from_client_secrets_file(str(client_secret_file), SCOPES)
        creds = flow.run_local_server(port=0, prompt="consent")

    token_file.write_text(creds.to_json(), encoding="utf-8")
    print(f"Credentials saved to {token_file}")
    return creds


def main():
    parser = argparse.ArgumentParser(description="Generate a YouTube OAuth token JSON file.")
    parser.add_argument(
        "--client-secret",
        default="client_secret.json",
        help="Google OAuth client secret JSON file. Relative paths are resolved from this backend folder.",
    )
    parser.add_argument(
        "--token",
        default="token.json",
        help="Output token JSON file. Relative paths are resolved from this backend folder.",
    )
    args = parser.parse_args()

    base_dir = Path(__file__).resolve().parent
    client_secret_file = Path(args.client_secret)
    token_file = Path(args.token)

    if not client_secret_file.is_absolute():
        client_secret_file = base_dir / client_secret_file
    if not token_file.is_absolute():
        token_file = base_dir / token_file

    creds = get_credentials(client_secret_file, token_file)
    print("Successfully obtained YouTube credentials.")
    print(f"Client ID: {creds.client_id}")
    print(f"Scopes: {json.dumps(list(creds.scopes or []))}")


if __name__ == "__main__":
    main()
