# HWID Licensing - Operator Notes

## Security rules

- Never ship `license-private.pem`.
- Keep private key only on licensing server.
- Ship only public key in Electron app.
- Use strong admin password hash and session secret.

## Quick run

```powershell
cd licensing-server
npm install
npm run gen:keys
npm run gen:admin-hash -- "StrongPassword"
Copy-Item .env.example .env
# edit .env and paste hash
npm start
```

Then start app:

```powershell
$env:VOS_LICENSE_SERVER_URL="http://YOUR_SERVER_IP:8787"
$env:VOS_LICENSE_PUBLIC_KEY_PATH="E:\VyapaarOS-Electron\licensing-server\keys\license-public.pem"
npm start
```

## CASH PAYMENT WORKFLOW - Step by Step

### STEP 1: Customer Pays You
> Customer gives you cash for the software (example: Rs. 5,000)

### STEP 2: Open Admin Panel on Your Computer
> Open browser and go to: `http://localhost:8787/admin`
> 
> Login with:
> - Username: `admin`
> - Password: (The password you set during setup)

### STEP 3: Create License (Fill the Form)
In the **Create License** section, fill these fields:

| Field | Example | Notes |
|-------|---------|-------|
| License key | Leave blank | System auto-generates automatically |
| Customer name | `Rajesh Kumar` | Customer's full name |
| Customer phone | `9876543210` | Their phone number |
| Plan | `pro` | (Keep this - don't change) |
| Max Devices | `1` | How many computers can use this? (1 = single computer) |
| Expires On | `2026-12-31` | When should license stop working? (Leave blank = never) |
| Notes | `Paid on 29-Apr-2026` | Optional - your own notes |

Click **Create License** button.

### STEP 4: You Get License Key
A new license key appears in the **Licenses** table below. Example:
```
LICENSE_ABC123XYZ789DEFGH456
```

### STEP 5: Give to Customer
Send customer:
1. The **license key** (copy from the table)
2. The **installer file** (VyapaarOS-Electron.exe or installer)

### STEP 6: Customer Installs & Activates
Customer does this on their computer:
1. Install the software
2. Open the app
3. Paste the license key when prompted
4. Click **Activate**
5. Done! HWID automatically binds to their computer

---

## If Hardware Changes Later

**Customer tells you:** "I replaced my motherboard" or "I upgraded my PC"

**You do this:**
1. Open admin panel → `http://localhost:8787/admin`
2. Find customer's license in the **Licenses** table
3. Click **Reset Devices** button
4. Tell customer to run the app again and activate again

---

## Summary
- **You:** Create license → Send key to customer
- **Customer:** Enters key → App works automatically
- **Hardware change:** Click Reset Devices → Customer reactivates
