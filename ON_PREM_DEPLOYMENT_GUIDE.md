# On-Premises Deployment Guide - Sanghvi IPDR System

## Overview

This guide will help you deploy the complete IPDR system on your own server/infrastructure.

---

## System Requirements

### Hardware Requirements (Minimum)
- **CPU:** 4 cores (8 cores recommended for high traffic)
- **RAM:** 8GB (16GB recommended)
- **Disk:** 100GB SSD (500GB+ for production with 1 year data retention)
- **Network:** Static IP address, 1Gbps network interface

### Software Requirements
- **OS:** Ubuntu 20.04/22.04 LTS (or similar Linux distribution)
- **MongoDB:** 5.0 or higher
- **Python:** 3.9 or higher
- **Node.js:** 18.x or higher
- **Nginx:** Latest (for reverse proxy)

---

## Step 1: Prepare Your Server

### Install System Updates
```bash
sudo apt update && sudo apt upgrade -y
```

### Install Required Software
```bash
# Install MongoDB
wget -qO - https://www.mongodb.org/static/pgp/server-6.0.asc | sudo apt-key add -
echo "deb [ arch=amd64,arm64 ] https://repo.mongodb.org/apt/ubuntu $(lsb_release -sc)/mongodb-org/6.0 multiverse" | sudo tee /etc/apt/sources.list.d/mongodb-org-6.0.list
sudo apt update
sudo apt install -y mongodb-org
sudo systemctl start mongod
sudo systemctl enable mongod

# Install Python 3.9+
sudo apt install -y python3 python3-pip python3-venv

# Install Node.js 18.x
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt install -y nodejs

# Install Nginx
sudo apt install -y nginx

# Install Yarn
npm install -g yarn

# Install other dependencies
sudo apt install -y git supervisor
```

---

## Step 2: Create Deployment Directory

```bash
# Create application directory
sudo mkdir -p /opt/sanghvi-ipdr
sudo chown $USER:$USER /opt/sanghvi-ipdr
cd /opt/sanghvi-ipdr
```

---

## Step 3: Export Application from Cloud

### Method 1: Using Git (Recommended)

If you have the code in a git repository:
```bash
git clone YOUR_REPOSITORY_URL /opt/sanghvi-ipdr
cd /opt/sanghvi-ipdr
```

### Method 2: Manual Transfer

From your cloud server, create a deployment package:

```bash
# On cloud server - create deployment package
cd /app
tar -czf sanghvi-ipdr-deploy.tar.gz \
  backend/ \
  frontend/ \
  scripts/ \
  *.md \
  --exclude backend/__pycache__ \
  --exclude frontend/node_modules \
  --exclude frontend/build

# Download to your local machine
# Then upload to on-prem server
```

On your on-prem server:
```bash
cd /opt/sanghvi-ipdr
tar -xzf sanghvi-ipdr-deploy.tar.gz
```

### Method 3: Direct Copy (if accessible)

If you can access both servers:
```bash
# From on-prem server
rsync -avz --exclude 'node_modules' --exclude '__pycache__' --exclude 'build' \
  root@CLOUD_SERVER_IP:/app/ /opt/sanghvi-ipdr/
```

---

## Step 4: Configure Backend

### Create Virtual Environment
```bash
cd /opt/sanghvi-ipdr/backend
python3 -m venv venv
source venv/bin/activate
pip install --upgrade pip
pip install -r requirements.txt
```

### Configure Environment Variables
```bash
nano /opt/sanghvi-ipdr/backend/.env
```

**Edit with your local settings:**
```env
# MongoDB Configuration
MONGO_URL=mongodb://localhost:27017
DB_NAME=sanghvi_ipdr

# Security
SECRET_KEY=YOUR_SECURE_SECRET_KEY_CHANGE_THIS_12345
CORS_ORIGINS=http://localhost:3000,http://YOUR_SERVER_IP:3000,http://YOUR_DOMAIN

# Backend Port (internal)
PORT=8001
```

### Initialize Database
```bash
# Create MongoDB database and super admin
source venv/bin/activate
python -c "
from motor.motor_asyncio import AsyncIOMotorClient
import asyncio
from passlib.context import CryptContext
import os

async def init_db():
    client = AsyncIOMotorClient('mongodb://localhost:27017')
    db = client['sanghvi_ipdr']
    
    # Check if admin exists
    admin = await db.users.find_one({'username': 'admin'})
    if not admin:
        pwd_context = CryptContext(schemes=['bcrypt'], deprecated='auto')
        admin_user = {
            'id': 'admin-001',
            'username': 'admin',
            'email': 'admin@sanghvi.local',
            'role': 'super_admin',
            'is_active': True,
            'created_at': '2025-01-01T00:00:00+00:00',
            'password_hash': pwd_context.hash('admin123')
        }
        await db.users.insert_one(admin_user)
        print('✅ Super admin created: admin/admin123')
    else:
        print('✅ Admin already exists')
    
    # Create indexes
    await db.ipdr_records.create_index([('created_at', -1)])
    await db.ipdr_records.create_index([('source_ip', 1)])
    await db.ipdr_records.create_index([('session_start_time', -1)])
    print('✅ Database indexes created')

asyncio.run(init_db())
"
```

---

## Step 5: Configure Frontend

```bash
cd /opt/sanghvi-ipdr/frontend

# Install dependencies
yarn install

# Configure environment
nano .env
```

**Edit with your server details:**
```env
# Backend URL - use your server's IP or domain
REACT_APP_BACKEND_URL=http://YOUR_SERVER_IP
# Or if using domain:
# REACT_APP_BACKEND_URL=http://ipdr.yourcompany.local

# Other settings
REACT_APP_ENABLE_VISUAL_EDITS=false
ENABLE_HEALTH_CHECK=false
```

### Build Frontend
```bash
yarn build
```

---

## Step 6: Configure Nginx

```bash
sudo nano /etc/nginx/sites-available/sanghvi-ipdr
```

**Add this configuration:**
```nginx
# Sanghvi IPDR System

upstream backend {
    server 127.0.0.1:8001;
}

server {
    listen 80;
    server_name YOUR_SERVER_IP ipdr.yourcompany.local;
    
    client_max_body_size 20M;

    # Frontend - React App
    location / {
        root /opt/sanghvi-ipdr/frontend/build;
        try_files $uri $uri/ /index.html;
        
        # Cache static assets
        location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg)$ {
            expires 1y;
            add_header Cache-Control "public, immutable";
        }
    }

    # Backend API
    location /api {
        proxy_pass http://backend;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
        
        # Timeouts for long-running requests
        proxy_connect_timeout 60s;
        proxy_send_timeout 60s;
        proxy_read_timeout 60s;
    }
}
```

**Enable the site:**
```bash
sudo ln -s /etc/nginx/sites-available/sanghvi-ipdr /etc/nginx/sites-enabled/
sudo rm /etc/nginx/sites-enabled/default  # Remove default site
sudo nginx -t  # Test configuration
sudo systemctl restart nginx
```

---

## Step 7: Create Systemd Services

### Backend Service

```bash
sudo nano /etc/systemd/system/sanghvi-backend.service
```

```ini
[Unit]
Description=Sanghvi IPDR Backend API
After=network.target mongodb.service

[Service]
Type=simple
User=www-data
WorkingDirectory=/opt/sanghvi-ipdr/backend
Environment="PATH=/opt/sanghvi-ipdr/backend/venv/bin"
ExecStart=/opt/sanghvi-ipdr/backend/venv/bin/uvicorn server:app --host 0.0.0.0 --port 8001
Restart=always
RestartSec=10

[Install]
WantedBy=multi-user.target
```

### NetFlow Collector Service

```bash
sudo nano /etc/systemd/system/sanghvi-netflow.service
```

```ini
[Unit]
Description=Sanghvi IPDR NetFlow Collector
After=network.target mongodb.service

[Service]
Type=simple
User=root
WorkingDirectory=/opt/sanghvi-ipdr/backend
Environment="PATH=/opt/sanghvi-ipdr/backend/venv/bin"
ExecStart=/opt/sanghvi-ipdr/backend/venv/bin/python netflow_collector.py
Restart=always
RestartSec=10
StandardOutput=append:/var/log/netflow_collector.log
StandardError=append:/var/log/netflow_collector.log

[Install]
WantedBy=multi-user.target
```

### Enable and Start Services

```bash
# Reload systemd
sudo systemctl daemon-reload

# Enable services to start on boot
sudo systemctl enable sanghvi-backend
sudo systemctl enable sanghvi-netflow

# Start services
sudo systemctl start sanghvi-backend
sudo systemctl start sanghvi-netflow

# Check status
sudo systemctl status sanghvi-backend
sudo systemctl status sanghvi-netflow
```

---

## Step 8: Configure Firewall

```bash
# Allow HTTP/HTTPS
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp

# Allow NetFlow port
sudo ufw allow 2055/udp

# Allow SSH (if not already)
sudo ufw allow 22/tcp

# Enable firewall
sudo ufw enable
sudo ufw status
```

---

## Step 9: Configure MikroTik

Now configure your MikroTik to send NetFlow to your **local server IP**:

```routeros
/ip traffic-flow
set enabled=yes interfaces=all cache-entries=16k active-flow-timeout=1m inactive-flow-timeout=15s

/ip traffic-flow target
add address=YOUR_LOCAL_SERVER_IP:2055 version=5

/ip traffic-flow print
/ip traffic-flow target print
/ping YOUR_LOCAL_SERVER_IP count=10
```

**Example with local IP:**
```routeros
/ip traffic-flow target
add address=192.168.1.100:2055 version=5
```

---

## Step 10: Verify Deployment

### Check Services
```bash
# Check backend
curl http://localhost:8001/api/auth/me
# Should return 401 (expected - no auth token)

# Check frontend
curl http://localhost/
# Should return HTML

# Check NetFlow collector
tail -f /var/log/netflow_collector.log
```

### Access Web Interface
```
http://YOUR_SERVER_IP
```

Login with: `admin` / `admin123`

---

## Step 11: Optional - SSL/TLS Configuration

### Using Let's Encrypt (if you have a domain)

```bash
# Install certbot
sudo apt install -y certbot python3-certbot-nginx

# Get certificate
sudo certbot --nginx -d ipdr.yourcompany.com

# Auto-renewal is set up automatically
```

### Using Self-Signed Certificate (for internal use)

```bash
# Generate certificate
sudo openssl req -x509 -nodes -days 365 -newkey rsa:2048 \
  -keyout /etc/ssl/private/sanghvi-selfsigned.key \
  -out /etc/ssl/certs/sanghvi-selfsigned.crt

# Update Nginx config
sudo nano /etc/nginx/sites-available/sanghvi-ipdr
```

Add SSL configuration:
```nginx
server {
    listen 443 ssl http2;
    server_name YOUR_SERVER_IP;
    
    ssl_certificate /etc/ssl/certs/sanghvi-selfsigned.crt;
    ssl_certificate_key /etc/ssl/private/sanghvi-selfsigned.key;
    
    # ... rest of configuration
}

# Redirect HTTP to HTTPS
server {
    listen 80;
    server_name YOUR_SERVER_IP;
    return 301 https://$server_name$request_uri;
}
```

---

## Management Commands

### Service Control
```bash
# Backend
sudo systemctl start sanghvi-backend
sudo systemctl stop sanghvi-backend
sudo systemctl restart sanghvi-backend
sudo systemctl status sanghvi-backend

# NetFlow Collector
sudo systemctl start sanghvi-netflow
sudo systemctl stop sanghvi-netflow
sudo systemctl restart sanghvi-netflow
sudo systemctl status sanghvi-netflow

# Nginx
sudo systemctl restart nginx
sudo systemctl status nginx
```

### View Logs
```bash
# Backend logs
sudo journalctl -u sanghvi-backend -f

# NetFlow logs
tail -f /var/log/netflow_collector.log

# Nginx logs
tail -f /var/log/nginx/access.log
tail -f /var/log/nginx/error.log
```

### Database Management
```bash
# MongoDB shell
mongosh

# Use database
use sanghvi_ipdr

# Count records
db.ipdr_records.countDocuments()

# View recent records
db.ipdr_records.find().sort({created_at:-1}).limit(5)

# Database backup
mongodump --db sanghvi_ipdr --out /backup/mongodb/$(date +%Y%m%d)

# Database restore
mongorestore --db sanghvi_ipdr /backup/mongodb/20250101/sanghvi_ipdr
```

---

## Backup Strategy

### Automated Daily Backup Script

```bash
sudo nano /opt/sanghvi-ipdr/scripts/backup.sh
```

```bash
#!/bin/bash
BACKUP_DIR="/backup/sanghvi-ipdr"
DATE=$(date +%Y%m%d_%H%M%S)

# Create backup directory
mkdir -p $BACKUP_DIR/$DATE

# Backup MongoDB
mongodump --db sanghvi_ipdr --out $BACKUP_DIR/$DATE/mongodb

# Backup application config
cp -r /opt/sanghvi-ipdr/backend/.env $BACKUP_DIR/$DATE/
cp -r /opt/sanghvi-ipdr/frontend/.env $BACKUP_DIR/$DATE/

# Compress
cd $BACKUP_DIR
tar -czf sanghvi-backup-$DATE.tar.gz $DATE
rm -rf $DATE

# Keep only last 30 days
find $BACKUP_DIR -name "*.tar.gz" -mtime +30 -delete

echo "Backup completed: sanghvi-backup-$DATE.tar.gz"
```

```bash
chmod +x /opt/sanghvi-ipdr/scripts/backup.sh

# Add to crontab for daily backup at 2 AM
sudo crontab -e
```

Add line:
```
0 2 * * * /opt/sanghvi-ipdr/scripts/backup.sh >> /var/log/sanghvi-backup.log 2>&1
```

---

## Monitoring & Maintenance

### Health Check Script

```bash
nano /opt/sanghvi-ipdr/scripts/healthcheck.sh
```

```bash
#!/bin/bash

echo "=== Sanghvi IPDR Health Check ==="
echo "Date: $(date)"
echo ""

# Check backend
echo "Backend API:"
curl -s http://localhost:8001/api/dashboard/stats > /dev/null && echo "  ✅ Running" || echo "  ❌ Down"

# Check NetFlow collector
echo "NetFlow Collector:"
ps aux | grep netflow_collector | grep -v grep > /dev/null && echo "  ✅ Running" || echo "  ❌ Down"

# Check MongoDB
echo "MongoDB:"
mongosh --quiet --eval "db.adminCommand('ping')" > /dev/null 2>&1 && echo "  ✅ Running" || echo "  ❌ Down"

# Check Nginx
echo "Nginx:"
systemctl is-active --quiet nginx && echo "  ✅ Running" || echo "  ❌ Down"

# Check disk space
echo ""
echo "Disk Usage:"
df -h / | tail -1

# Check database size
echo ""
echo "Database Size:"
mongosh --quiet --eval "db.stats().dataSize" sanghvi_ipdr 2>/dev/null | awk '{print $1/1024/1024/1024 " GB"}'

# Check recent records
echo ""
echo "Records (last hour):"
ONE_HOUR_AGO=$(date -u -d '1 hour ago' '+%Y-%m-%dT%H:%M:%S')
mongosh --quiet sanghvi_ipdr --eval "db.ipdr_records.countDocuments({created_at: {\$gte: '$ONE_HOUR_AGO'}})" 2>/dev/null
```

```bash
chmod +x /opt/sanghvi-ipdr/scripts/healthcheck.sh
```

---

## Troubleshooting

### Backend Not Starting
```bash
# Check logs
sudo journalctl -u sanghvi-backend -n 50

# Check if port is in use
sudo netstat -tlnp | grep 8001

# Test manually
cd /opt/sanghvi-ipdr/backend
source venv/bin/activate
uvicorn server:app --host 0.0.0.0 --port 8001
```

### NetFlow Not Receiving
```bash
# Check collector logs
tail -f /var/log/netflow_collector.log

# Check if port is open
sudo netstat -ulnp | grep 2055

# Test with packet
cd /opt/sanghvi-ipdr/scripts
python3 test_netflow_packet.py localhost 2055
```

### Frontend Not Loading
```bash
# Check Nginx config
sudo nginx -t

# Check Nginx logs
tail -f /var/log/nginx/error.log

# Rebuild frontend
cd /opt/sanghvi-ipdr/frontend
yarn build
sudo systemctl restart nginx
```

---

## Performance Tuning

### MongoDB Optimization

```bash
mongosh
```

```javascript
use sanghvi_ipdr

// Create indexes
db.ipdr_records.createIndex({created_at: -1})
db.ipdr_records.createIndex({source_ip: 1})
db.ipdr_records.createIndex({session_start_time: -1})
db.ipdr_records.createIndex({subscriber_id: 1})

// Enable compression
db.runCommand({
  setParameter: 1,
  wiredTigerEngineConfigString: "cache_size=2GB"
})
```

### Nginx Optimization

```nginx
# Add to /etc/nginx/nginx.conf
worker_processes auto;
worker_connections 4096;

gzip on;
gzip_types text/plain text/css application/json application/javascript text/xml application/xml;
```

---

## Security Hardening

```bash
# Change default admin password immediately after first login

# Restrict MongoDB to localhost only
sudo nano /etc/mongod.conf
```

```yaml
net:
  bindIp: 127.0.0.1
```

```bash
sudo systemctl restart mongod

# Set up MongoDB authentication (optional)
mongosh
```

```javascript
use admin
db.createUser({
  user: "sanghvi_admin",
  pwd: "STRONG_PASSWORD_HERE",
  roles: ["readWriteAnyDatabase", "dbAdminAnyDatabase"]
})
```

---

## Summary

Your on-premises IPDR system is now deployed with:

- ✅ Backend API running on port 8001
- ✅ Frontend accessible via web browser
- ✅ NetFlow collector on port 2055
- ✅ MongoDB database
- ✅ Nginx reverse proxy
- ✅ Systemd services for auto-start
- ✅ Firewall configured
- ✅ Backup system in place

**Access your system:**
- Web: `http://YOUR_SERVER_IP`
- Login: `admin` / `admin123`

**Configure MikroTik:**
```routeros
/ip traffic-flow target add address=YOUR_SERVER_IP:2055 version=5
```

All data stays on your premises with full control!
