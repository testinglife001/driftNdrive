import os


def run_auth():
    try:
        from google_auth_oauthlib.flow import InstalledAppFlow
    except ImportError:
        raise ImportError(
            "Missing dependency. Install:\n"
            "pip install google-auth-oauthlib"
        )

    CLIENT_SECRET_FILE = "client_secret.json"

    if not os.path.exists(CLIENT_SECRET_FILE):
        raise FileNotFoundError("client_secret.json not found")

    flow = InstalledAppFlow.from_client_secrets_file(
        CLIENT_SECRET_FILE,
        scopes=["https://www.googleapis.com/auth/youtube.upload"]
    )

    creds = flow.run_local_server(port=0)

    with open("token.json", "w") as f:
        f.write(creds.to_json())

    print("✅ token.json generated successfully")


if __name__ == "__main__":
    run_auth()