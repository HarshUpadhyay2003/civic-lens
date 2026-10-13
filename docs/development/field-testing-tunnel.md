# Developer Guide: Secure Mobile Field Testing via HTTPS Tunnel

> **DEVELOPMENT / FIELD TESTING ONLY**  
> This HTTPS tunneling setup is temporary developer infrastructure used exclusively for validating real device GPS, camera, and PWA capabilities on a physical phone over cellular networks. It is **NOT** part of the CivicLens production deployment architecture.

---

## 1. Why HTTPS Tunneling is Required for Mobile Field Testing

Modern mobile browsers (iOS Safari, Android Chrome, Edge) strictly enforce the **Secure Contexts** specification:
- **`navigator.geolocation`** and high-accuracy GPS permissions are **disabled** on plain HTTP origins (`http://192.168.x.x:3000`).
- Accessing the app over **HTTPS** via a secure public domain enables mobile browsers to grant location permissions and provide real hardware GPS telemetry.
- HTTPS tunneling allows you to test CivicLens on a physical phone outside the home/office Wi-Fi network while your development laptop stays running at home.

---

## 2. Step-by-Step Field Testing Workflow

### Step 1: Start the CivicLens Next.js Server
On your development machine, start the local server:
```bash
cd web
npm run dev:host
```
*The server will be running locally on `http://localhost:3000`.*

### Step 2: Launch the Temporary HTTPS Tunnel
In a second terminal window, launch the HTTPS tunnel:
```bash
cd web
npm run tunnel

```
*Alternatively, you can run:*
```bash
npx localtunnel --port 3000
```
*Or using Cloudflare Tunnel (if installed):*
```bash
cloudflared tunnel --url http://localhost:3000
```

### Step 3: Obtain the Secure HTTPS URL
The terminal will display your temporary HTTPS address, for example:
```text
your url is: https://civiclens-field-test.loca.lt
```

### Step 4: Open the HTTPS URL on your Physical Phone
1. Disconnect your phone from Wi-Fi (or switch to cellular data) to simulate real field conditions.
2. Open Chrome, Safari, or Edge on your phone and navigate to the HTTPS URL.
3. Confirm the browser URL bar displays the **HTTPS lock icon** indicating a secure context.

### Step 5: Validate Field Evidence Capture & GPS
1. Tap **Report an issue**.
2. When prompted by the browser, tap **Allow** for Location Access.
3. Verify the location status pill transitions from `Getting your location…` to `Location captured · ±Xm` (e.g. `±8m` or `±12m`).
4. Snap a photo of waste or upload an image from the device gallery.
5. In **Evidence Review**, confirm the exact capture timestamp, category selection, and real GPS accuracy radius.
6. Confirm report submission.

### Step 6: Stop the Tunnel
When field testing is finished, press `Ctrl + C` in the tunnel terminal window to terminate the public link.

---

## 3. Architecture & Local Storage Note

> [!NOTE]
> **Local Storage Limitation**: Reports are currently stored locally in the browser (`localStorage`) for development testing. Reports created on a physical phone will remain on that phone and are not yet synchronized across devices. Centralized backend persistence and database synchronization will be introduced in **Milestone V0.3**.
