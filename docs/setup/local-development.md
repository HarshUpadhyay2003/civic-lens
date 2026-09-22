# Local Development & Physical Phone Testing Guide

## 1. Standard Desktop Development

### Frontend (`web`)
```powershell
cd web
npm run dev
```
Runs locally at [http://localhost:3000](http://localhost:3000).

### Backend (`backend`)
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements/dev.txt
uvicorn app.main:app --reload --port 8000
```
Runs at [http://localhost:8000](http://localhost:8000). Health check at `http://localhost:8000/health`.

---

## 2. Physical Phone & Real Device Testing Procedure

To test the mobile camera and PWA experience on an actual physical phone:

### Step 1: Connect Phone & Computer to Same Local Wi-Fi
Ensure your PC and phone are connected to the same Wi-Fi network.

### Step 2: Find Your PC's Local IP Address
In PowerShell on your PC:
```powershell
ipconfig
```
Look for `IPv4 Address` under your active Wi-Fi / Ethernet adapter (e.g., `192.168.1.105` or `10.0.0.15`).

### Step 3: Start Next.js Host Server
In `web` directory, run:
```powershell
npm run dev:host
```
*(This executes `next dev -H 0.0.0.0`, allowing network devices on your Wi-Fi to connect).*

### Step 4: Open CivicLens Clean on Your Phone
On your physical phone's browser (Safari on iOS / Chrome on Android), navigate to:
```text
http://<YOUR_LOCAL_IP>:3000
```
*(Example: `http://192.168.1.105:3000`)*

### Step 5: Test PWA & Camera Capture
1. **Add to Home Screen**: Tap browser menu -> *Add to Home Screen* / *Install App*.
2. **Launch PWA**: Open CivicLens from phone home screen.
3. **Report Flow**: Tap **"Report an issue"** -> Tap shutter -> Phone's native rear camera opens -> Capture real waste photo -> Retake / Continue -> Review actual photo -> Submit.

> **Note on Secure Contexts**: On iOS Safari and Chrome Android, camera access via `<input type="file" capture="environment">` works over standard LAN HTTP (`http://192.168.x.x:3000`). If WebRTC media streams are tested in future milestones, use HTTPS via `ngrok http 3000` or local SSL certificates.

---

## 3. Running Automated Tests

### Backend Tests
```powershell
cd backend
.\.venv\Scripts\pytest
```

### Frontend Build & Lint Verification
```powershell
cd web
npm run build
npm run lint
```
