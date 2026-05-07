# VyapaarOS Licensing Server

This is a private HWID licensing server + owner-only admin panel.

## 1) Install

```powershell
cd licensing-server
npm install
```

## 2) Generate RSA key pair

```powershell
npm run gen:keys
```

This creates:

- `licensing-server/keys/license-private.pem` (keep secret)
- `licensing-server/keys/license-public.pem` (safe to share with app)

## 3) Create admin password hash

```powershell
npm run gen:admin-hash -- "YourStrongPasswordHere"
```

Copy output hash.

## 4) Configure `.env`

```powershell
Copy-Item .env.example .env
```

Edit `.env`:

- set `ADMIN_USERNAME`
- set `ADMIN_PASSWORD_HASH` (from step 3)
- set `ADMIN_SESSION_SECRET` to a long random value
- optional: set `ADMIN_ALLOW_IPS` for strict panel access

## 5) Start server

```powershell
npm start
```

- Admin panel: `http://YOUR_SERVER_IP:8787/admin/login`
- Client activation API:
  - `POST /api/client/activate`
  - `POST /api/client/validate`

## 6) Connect Electron app to this server

Set runtime env variables before starting Electron:

```powershell
$env:VOS_LICENSE_SERVER_URL="http://YOUR_SERVER_IP:8787"
$env:VOS_LICENSE_PUBLIC_KEY_PATH="E:\VyapaarOS-Electron\licensing-server\keys\license-public.pem"
npm start
```

For production EXE:

- place the same public key content into `assets/license-public.pem`
- build installer after that.

## Owner workflow after payment

1. Open admin panel.
2. Create license for customer.
3. Send installer + license key.
4. Customer activates once on their machine.
5. If customer changes machine, use **Reset Devices** on that license, then customer reactivates.
