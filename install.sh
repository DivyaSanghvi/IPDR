#!/bin/bash

echo "=========================================="
echo "Sanghvi IPDR - On-Premises Installation"
echo "=========================================="
echo ""

# Check if running as root
if [ "$EUID" -ne 0 ]; then 
    echo "❌ Please run as root (use sudo)"
    exit 1
fi

echo "This script will install Sanghvi IPDR system on this server."
echo ""
read -p "Continue? (y/n) " -n 1 -r
echo ""
if [[ ! $REPLY =~ ^[Yy]$ ]]; then
    exit 1
fi

# Install dependencies
echo ""
echo "📦 Installing system dependencies..."
apt update
apt install -y python3 python3-pip python3-venv nodejs npm nginx supervisor mongodb-org

# Install yarn
npm install -g yarn

# Create application directory
echo ""
echo "📁 Creating application directory..."
mkdir -p /opt/sanghvi-ipdr
cp -r ./* /opt/sanghvi-ipdr/

# Setup backend
echo ""
echo "🔧 Setting up backend..."
cd /opt/sanghvi-ipdr/backend
python3 -m venv venv
source venv/bin/activate
pip install --upgrade pip
pip install -r requirements.txt

# Configure backend environment
if [ ! -f .env ]; then
    cp .env.example .env
    echo "⚠️  Please edit /opt/sanghvi-ipdr/backend/.env with your configuration"
fi

# Setup frontend
echo ""
echo "🔧 Setting up frontend..."
cd /opt/sanghvi-ipdr/frontend
yarn install

# Configure frontend environment
if [ ! -f .env ]; then
    cp .env.example .env
    echo "⚠️  Please edit /opt/sanghvi-ipdr/frontend/.env with your server IP"
fi

echo ""
echo "✅ Installation complete!"
echo ""
echo "Next steps:"
echo "1. Edit /opt/sanghvi-ipdr/backend/.env"
echo "2. Edit /opt/sanghvi-ipdr/frontend/.env"
echo "3. Build frontend: cd /opt/sanghvi-ipdr/frontend && yarn build"
echo "4. Configure Nginx (see ON_PREM_DEPLOYMENT_GUIDE.md)"
echo "5. Set up systemd services (see ON_PREM_DEPLOYMENT_GUIDE.md)"
echo ""
echo "Full documentation: /opt/sanghvi-ipdr/ON_PREM_DEPLOYMENT_GUIDE.md"
echo ""

