#!/bin/bash

# Sanghvi IPDR - Create Deployment Package
# This script creates a deployment package for on-premises installation

PACKAGE_NAME="sanghvi-ipdr-onprem-$(date +%Y%m%d).tar.gz"
TEMP_DIR="/tmp/sanghvi-ipdr-deploy"

echo "=========================================="
echo "Sanghvi IPDR - Deployment Package Creator"
echo "=========================================="
echo ""

# Create temporary directory
rm -rf $TEMP_DIR
mkdir -p $TEMP_DIR

echo "📦 Creating deployment package..."
echo ""

# Copy backend files
echo "Copying backend files..."
mkdir -p $TEMP_DIR/backend
cp -r /app/backend/*.py $TEMP_DIR/backend/
cp /app/backend/requirements.txt $TEMP_DIR/backend/
cp /app/backend/.env $TEMP_DIR/backend/.env.example

# Copy frontend files (source, not build)
echo "Copying frontend files..."
mkdir -p $TEMP_DIR/frontend
cp -r /app/frontend/src $TEMP_DIR/frontend/
cp -r /app/frontend/public $TEMP_DIR/frontend/
cp /app/frontend/package.json $TEMP_DIR/frontend/
cp /app/frontend/tailwind.config.js $TEMP_DIR/frontend/
cp /app/frontend/postcss.config.js $TEMP_DIR/frontend/
cp /app/frontend/.env $TEMP_DIR/frontend/.env.example

# Copy scripts
echo "Copying utility scripts..."
mkdir -p $TEMP_DIR/scripts
cp /app/scripts/*.sh $TEMP_DIR/scripts/ 2>/dev/null || true
cp /app/scripts/*.py $TEMP_DIR/scripts/ 2>/dev/null || true

# Copy documentation
echo "Copying documentation..."
cp /app/*.md $TEMP_DIR/

# Create installation script
echo "Creating installation script..."
cat > $TEMP_DIR/install.sh << 'INSTALL_EOF'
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

INSTALL_EOF

chmod +x $TEMP_DIR/install.sh

# Create README
cat > $TEMP_DIR/README.txt << 'README_EOF'
Sanghvi IPDR System - On-Premises Deployment Package
====================================================

This package contains everything needed to deploy the Sanghvi IPDR system
on your own infrastructure.

Quick Start:
-----------
1. Extract this package on your server
2. Run: sudo ./install.sh
3. Follow the installation prompts
4. Configure the system as described in ON_PREM_DEPLOYMENT_GUIDE.md

System Requirements:
------------------
- Ubuntu 20.04/22.04 LTS (or similar)
- 4 CPU cores (8 recommended)
- 8GB RAM (16GB recommended)
- 100GB disk space (500GB+ for production)
- Static IP address

What's Included:
--------------
- Backend (FastAPI + Python)
- Frontend (React)
- NetFlow Collector
- Utility scripts
- Complete documentation
- Installation script

Documentation:
-------------
- ON_PREM_DEPLOYMENT_GUIDE.md - Complete deployment guide
- NETFLOW_SETUP_GUIDE.md - Router configuration
- MIKROTIK_PUBLIC_IP_CONFIG.md - MikroTik specific setup
- COMPLETE_FEATURES_GUIDE.md - Feature documentation

Support:
-------
For issues or questions, refer to the documentation files included
in this package.

Default Credentials:
------------------
Username: admin
Password: admin123

⚠️  IMPORTANT: Change the default password immediately after first login!

README_EOF

# Create deployment package
echo ""
echo "🗜️  Compressing deployment package..."
cd /tmp
tar -czf $PACKAGE_NAME sanghvi-ipdr-deploy/

# Move to /app
mv $PACKAGE_NAME /app/

# Cleanup
rm -rf $TEMP_DIR

echo ""
echo "=========================================="
echo "✅ Deployment package created successfully!"
echo "=========================================="
echo ""
echo "Package: /app/$PACKAGE_NAME"
echo "Size: $(du -h /app/$PACKAGE_NAME | cut -f1)"
echo ""
echo "To deploy on your server:"
echo "1. Copy $PACKAGE_NAME to your server"
echo "2. Extract: tar -xzf $PACKAGE_NAME"
echo "3. Run: cd sanghvi-ipdr-deploy && sudo ./install.sh"
echo "4. Follow ON_PREM_DEPLOYMENT_GUIDE.md for complete setup"
echo ""
echo "Download command (from this server):"
echo "scp root@$(hostname -I | awk '{print $1}'):/app/$PACKAGE_NAME ."
echo ""
