import requests
import json

def test_login():
    url = "http://localhost:8000/api/login"
    data = {
        "username": "admin",
        "password": "admin123"
    }
    
    try:
        print("🔍 Testing login...")
        print(f"URL: {url}")
        print(f"Data: {data}")
        
        response = requests.post(url, json=data, timeout=10)
        print(f"Status Code: {response.status_code}")
        print(f"Response: {response.text}")
        
        if response.status_code == 200:
            result = response.json()
            print("✅ Login thành công!")
            print(f"User: {result.get('user', {})}")
        else:
            print("❌ Login thất bại!")
            
    except requests.exceptions.ConnectionError:
        print("❌ Không thể kết nối đến server!")
    except requests.exceptions.Timeout:
        print("❌ Timeout khi kết nối!")
    except Exception as e:
        print(f"❌ Lỗi: {e}")

if __name__ == "__main__":
    test_login() 