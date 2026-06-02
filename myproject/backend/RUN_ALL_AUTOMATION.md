# Run All Automation

Use this file as the single command sheet for:
- Facebook group posting
- Marketplace listing automation
- Django backend-only automation
- Automobile and AutoVehicle test record creation

Run everything from the `backend/` folder.

## 1) Start Backend

```powershell
cd backend
.\venv\Scripts\python.exe manage.py runserver
```

Optional Celery workers:

```powershell
celery -A config worker -l info -P solo
celery -A config beat -l info
```

## 2) Create Test Records

### Create an `Automobile`

```powershell
cd backend
.\venv\Scripts\python.exe manage.py shell
```

Paste this:

```python
from automobile.models import Automobile

auto = Automobile.objects.create(
    title="2018 Toyota Premio",
    description="Clean car, local use, excellent condition.",
    vehicle_type="Car",
    location="Dhaka, Bangladesh",
    year=2018,
    make="Toyota",
    model="Premio",
    mileage="52000 km",
    body_type="Sedan",
    condition="Excellent",
    price="2450000",
    fuel_type="Petrol",
    transmission="Automatic",
    image_urls=[
        "https://example.com/image1.jpg",
        "https://example.com/image2.jpg",
    ],
    primary_image_url="https://example.com/image1.jpg",
)

print("Automobile ID:", auto.id)
exit()
```

### Create an `AutoVehicle`

```powershell
cd backend
.\venv\Scripts\python.exe manage.py shell
```

Paste this:

```python
from autovehicle.models import AutoVehicle

vehicle = AutoVehicle.objects.create(
    vehicle_type="Car",
    location="Dhaka, Bangladesh",
    year=2018,
    make="Toyota",
    model="Premio",
    mileage="52000 km",
    body_type="Sedan",
    condition="Excellent",
    price="2450000",
    fuel_type="Petrol",
    transmission="Automatic",
    description="Clean car, local use, excellent condition.",
    image_urls=[
        "https://example.com/image1.jpg",
        "https://example.com/image2.jpg",
    ],
)

print("AutoVehicle ID:", vehicle.id)
exit()
```

## 3) Facebook Group Automation

### From `Automobile`

Use the full Facebook group URL or the numeric group ID in the URL.

```powershell
cd backend
.\venv\Scripts\python.exe manage.py run_automation facebook_post --id=<AUTOMOBILE_ID> --group=https://www.facebook.com/groups/1494416699026734/
```

Example:

```powershell
.\venv\Scripts\python.exe manage.py run_automation facebook_post --id=1 --group=https://www.facebook.com/groups/1494416699026734/
```

### From `AutoVehicle`

```powershell
cd backend
.\venv\Scripts\python.exe manage.py run_automation post_fb --id=<AUTOVEHICLE_ID> --group=https://www.facebook.com/groups/1525111035935268/
```

Example:

```powershell
.\venv\Scripts\python.exe manage.py run_automation post_fb --id=1 --group=https://www.facebook.com/groups/1525111035935268/
```

## 4) Dynamic Form Automation

### From `Automobile`

```powershell
cd backend
.\venv\Scripts\python.exe manage.py run_automation fill_form --id=<AUTOMOBILE_ID> --url=https://www.facebook.com/marketplace/create/vehicle
```

Example:

```powershell
.\venv\Scripts\python.exe manage.py run_automation fill_form --id=1 --url=https://www.facebook.com/marketplace/create/vehicle
```

### From `AutoVehicle`

```powershell
cd backend
.\venv\Scripts\python.exe manage.py run_automation fill_form --id=<AUTOVEHICLE_ID> --url=https://www.facebook.com/marketplace/create/vehicle
```

Example:

```powershell
.\venv\Scripts\python.exe manage.py run_automation fill_form --id=1 --url=https://www.facebook.com/marketplace/create/vehicle
```

## 5) Marketplace Listing Automation

Marketplace automation uses two steps:
1. Queue the `Automobile`
2. Run the listing command on the created `MarketplaceListing` row

### Step 1: Queue the Automobile

```powershell
cd backend
.\venv\Scripts\python.exe manage.py shell
```

Paste this:

```python
from automobile.models import Automobile
from automobile.services.marketplace_queue import MarketplaceQueue

auto = Automobile.objects.get(pk=<AUTOMOBILE_ID>)
listing = MarketplaceQueue.enqueue(auto)
print("MarketplaceListing ID:", listing.id)
exit()
```

Example:

```python
from automobile.models import Automobile
from automobile.services.marketplace_queue import MarketplaceQueue

auto = Automobile.objects.get(pk=1)
listing = MarketplaceQueue.enqueue(auto)
print("MarketplaceListing ID:", listing.id)
exit()
```

### Step 2: Run Marketplace Listing

```powershell
cd backend
.\venv\Scripts\python.exe manage.py run_marketplace_listing --id=<MARKETPLACE_LISTING_ID>
```

Example:

```powershell
.\venv\Scripts\python.exe manage.py run_marketplace_listing --id=3
```

## 6) Browser Extension Automation

Load one of these folders in Chrome:

```text
E:\audwit\coding dj-react\djreact-driftNdrive\myproject\extension
```

or:

```text
E:\audwit\coding dj-react\djreact-driftNdrive\myproject\backend\browser_extension
```

Do **not** load:

- `backend\automobile\extension`
- `backend\autovehicle\extension`

Those are Django/Python automation packages, not Chrome unpacked extensions.

### Chrome Load Steps

1. Open `chrome://extensions`
2. Enable Developer mode
3. Click `Load unpacked`
4. Select one of the Chrome-loadable folders above

## 7) Command Summary

### Automobile

```powershell
.\venv\Scripts\python.exe manage.py run_automation fill_form --id=<AUTOMOBILE_ID> --url=<TARGET_FORM_URL>
.\venv\Scripts\python.exe manage.py run_automation facebook_post --id=<AUTOMOBILE_ID> --group=<GROUP_URL>
.\venv\Scripts\python.exe manage.py shell
.\venv\Scripts\python.exe manage.py run_marketplace_listing --id=<MARKETPLACE_LISTING_ID>
```

### AutoVehicle

```powershell
.\venv\Scripts\python.exe manage.py run_automation fill_form --id=<AUTOVEHICLE_ID> --url=<TARGET_FORM_URL>
.\venv\Scripts\python.exe manage.py run_automation post_fb --id=<AUTOVEHICLE_ID> --group=<GROUP_URL>
.\venv\Scripts\python.exe manage.py shell
```

## 8) Quick Reference

- `facebook_post` in `automobile` uses an `Automobile` ID
- `post_fb` in `autovehicle` uses an `AutoVehicle` ID
- `run_marketplace_listing` uses a `MarketplaceListing` ID
- A Facebook group can be passed as the full group URL
- If the group URL already contains digits after `/groups/`, that is the group ID
