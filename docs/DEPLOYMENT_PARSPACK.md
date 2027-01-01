# راهنمای استقرار روی سرور مجازی ایران (پارس‌پک / اوبونتو لینوکس)

این راهنما برای راه‌اندازی مستقل سامانه **مسیر نور** روی سرور Ubuntu Linux در دیتاسنتر ایران (پارس‌پک) همراه با Node.js، PostgreSQL، Nginx و HTTPS آماده شده است.

## ۱. پیش‌نیازهای سرور
- Ubuntu 22.04 LTS یا 24.04 LTS
- Node.js 20 LTS یا جدیدتر
- PostgreSQL 15+
- Nginx + Certbot (برای گواهی SSL رایگان Let's Encrypt)
- دامنه اختصاصی متصل به IP سرور

## ۲. نصب بسته‌های پایه
```bash
sudo apt update && sudo apt upgrade -y
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs postgresql postgresql-contrib nginx certbot python3-certbot-nginx
sudo npm install -g pm2
```

## ۳. آماده‌سازی پایگاه‌داده PostgreSQL
```bash
sudo -u postgres psql
CREATE DATABASE masire_noor;
CREATE USER masire_noor_user WITH ENCRYPTED PASSWORD 'CHANGE_ME_STRONG_PASSWORD';
GRANT ALL PRIVILEGES ON DATABASE masire_noor TO masire_noor_user;
\q
```
سپس ساختار ۱۶ جدول نرمال‌شده را اعمال کنید:
```bash
psql -U masire_noor_user -d masire_noor -f db/postgresql_schema.sql
```

## ۴. تنظیم متغیرهای محیطی (`.env`)
یک فایل `.env` در ریشه پروژه بسازید و مقادیر زیر را تنظیم کنید:
```env
PORT=3000
NODE_ENV=production
EITAA_BOT_TOKEN=YOUR_EITAA_MINI_APP_BOT_TOKEN
ADMIN_PASSWORD=YOUR_STRONG_ADMIN_PASSWORD
SESSION_SECRET=GENERATE_A_64_CHAR_RANDOM_SECRET
SQL_HOST=127.0.0.1
SQL_USER=masire_noor_user
SQL_PASSWORD=CHANGE_ME_STRONG_PASSWORD
SQL_DB_NAME=masire_noor
APP_URL=https://YOUR_DOMAIN.ir
```

## ۵. ساخت نسخه نهایی و اجرا با PM2
```bash
npm install
npm run build
pm2 start "npx tsx server.ts" --name masire-noor
pm2 save
pm2 startup
```

## ۶. تنظیم Nginx Reverse Proxy
```nginx
server {
    listen 80;
    server_name YOUR_DOMAIN.ir;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }
}
```
فعال‌سازی HTTPS:
```bash
sudo ln -s /etc/nginx/sites-available/masire-noor /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d YOUR_DOMAIN.ir
```

## ۷. پشتیبان‌گیری و بازیابی
- **پشتیبان‌گیری از PostgreSQL:**
  ```bash
  pg_dump -U masire_noor_user masire_noor | gzip > /backups/masire_noor_$(date +%F_%H%M).sql.gz
  ```
- **بازیابی:**
  ```bash
  gunzip -c /backups/FILE.sql.gz | psql -U masire_noor_user -d masire_noor
  ```
- **پشتیبان‌گیری از فایل `data/store.json` (در حالت فایل‌محور):**
  ```bash
  cp data/store.json /backups/store_$(date +%F_%H%M).json
  ```

## ۸. پایش سلامت (Health Check)
آدرس `GET /api/health` وضعیت فعال‌بودن سرور، زمان رسمی سرور و شمارش نشست‌های مسابقه را برمی‌گرداند.
