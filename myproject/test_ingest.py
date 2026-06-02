import requests
import json

def test_ingest():
    url = "http://127.0.0.1:8000/api/prospects/ingest/"
    payload = {
        "raw_text": "I am looking for a Toyota Axio 2021 model urgently. Budget is 20 lac. Please contact me if you have any seller.",
        "post_url": "https://www.facebook.com/groups/1494416699026734/posts/test_post_123/",
        "group_name": "https://www.facebook.com/groups/1494416699026734/"
    }
    
    try:
        print(f"Testing ingest endpoint: {url}")
        response = requests.post(url, json=payload)
        print(f"Status Code: {response.status_code}")
        print(f"Response Body: {response.text}")
        
        if response.status_code == 200:
            print("SUCCESS: Ingest endpoint is working.")
        else:
            print(f"FAILURE: Ingest endpoint returned {response.status_code}")
            
    except Exception as e:
        print(f"ERROR: Could not connect to backend: {e}")

if __name__ == "__main__":
    test_ingest()
