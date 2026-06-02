import os
import pickle
import json
from google.auth.transport.requests import Request
from google_auth_oauthlib.flow import InstalledAppFlow
from google.oauth2.credentials import Credentials

# If modifying these scopes, delete the file token.json.
# Define the scopes your application needs. For YouTube, you'll need appropriate scopes.
# Example scopes for YouTube Data API v3:
SCOPES = [
   'https://www.googleapis.com/auth/youtube.force-ssl',
   'https://www.googleapis.com/auth/userinfo.email',
   'https://www.googleapis.com/auth/userinfo.profile',
   'openid', # Explicitly include openid
]

CLIENT_SECRETS_FILE = 'client_secrets.json' # Path to your downloaded client secrets
TOKEN_FILE = 'token.json'                   # Where the generated token will be saved

def get_credentials():
    """
    Gets valid user credentials from storage or initiates an OAuth flow.
    """
    creds = None
        # The file token.json stores the user's access and refresh tokens, and is
        # created automatically when the authorization flow completes for the first time.
    if os.path.exists(TOKEN_FILE):
        try:
            with open(TOKEN_FILE, 'r', encoding='utf-8') as token:
                token_data = json.load(token)
                creds = Credentials.from_authorized_user_info(token_data, SCOPES)
        except Exception as e:
            print(f"Error loading existing token.json: {e}. Will re-authenticate.")
            creds = None # Ensure re-authentication if token is invalid

    # If there are no (valid) credentials available, let the user log in.
    if not creds or not creds.valid:
        if creds and creds.expired and creds.refresh_token:
            try:
                creds.refresh(Request())
                print("Credentials refreshed successfully.")
            except Exception as e:
                print(f"Error refreshing token: {e}. Need to re-authenticate.")
                creds = None # Force re-authentication
        else:
            # Start the OAuth flow
            if not os.path.exists(CLIENT_SECRETS_FILE):
                print(f"Error: {CLIENT_SECRETS_FILE} not found. Please download it from Google Cloud Console d place it     in the backend directory.")
                returnNone

            print(f"Initiating OAuth 2.0 flow. Check your browser for authorization.")
            flow = InstalledAppFlow.from_client_secrets_file(CLIENT_SECRETS_FILE, SCOPES)
            # Specify redirect URI for local development if needed; often defaults work.
            # For Desktop apps, it usually opens a browser automatically.
            creds = flow.run_local_server(port=0) # port=0 finds an available port

        # Save the credentials for the next run
        try:
            with open(TOKEN_FILE, 'w', encoding='utf-8') as token:
                token.write(creds.to_json())
            print(f"Credentials saved to {TOKEN_FILE}")
        except Exception as e:
            print(f"Error saving credentials to {TOKEN_FILE}: {e}")

    return creds

if __name__ == '__main__':
    credentials = get_credentials()
    if credentials:
        print("\nSuccessfully obtained or refreshed credentials.")
        # You can optionally print some credential details here, but avoid printing tokens directly.
        # print(f"Client ID: {credentials.client_id}")
        # print(f"Has Refresh Token: {bool(credentials.refresh_token)}")
    else:
        print("\nFailed to obtain credentials.")
