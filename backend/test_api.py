import requests
import time

def test_api():
    print("Testing API...")
    
    try:
        # Test health endpoint
        response = requests.get('http://localhost:8000/health')
        print(f"Health Status: {response.status_code}")
        print(f"Health Response: {response.text}")
        
        # Test users endpoint
        response = requests.get('http://localhost:8000/api/users')
        print(f"Users Status: {response.status_code}")
        print(f"Users Response: {response.text[:500]}")
        
        # Test roles endpoint
        response = requests.get('http://localhost:8000/api/roles')
        print(f"Roles Status: {response.status_code}")
        print(f"Roles Response: {response.text[:500]}")
        
        if response.status_code == 200:
            print("✅ API is working!")
        else:
            print("❌ API has issues")
            
    except requests.exceptions.ConnectionError:
        print("❌ Cannot connect to server. Server might not be running.")
    except Exception as e:
        print(f"❌ Error: {e}")

if __name__ == "__main__":
    test_api()
