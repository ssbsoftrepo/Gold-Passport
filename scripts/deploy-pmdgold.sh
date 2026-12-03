#!/usr/bin/env bash
# Deploy Gold Passport to AWS Lightsail and configure pmdgold.ssbsoft.com
set -e

KEY="/home/ssb/Skillsort-AWS-Pem-Key/LightsailDefaultKey-ap-south-1.pem"
HOST="ubuntu@13.200.119.156"
TARGET_DIR="~/gold-passport"
SSH="ssh -i $KEY -o StrictHostKeyChecking=no $HOST"

echo "=== 1. Checking SSH Connection ==="
chmod 400 "$KEY"
$SSH "echo 'Connected successfully to Lightsail server!'"

echo "=== 2. Syncing Application Code to Server ==="
$SSH "mkdir -p $TARGET_DIR"
rsync -avz --delete \
    -e "ssh -i $KEY -o StrictHostKeyChecking=no" \
    --exclude='.git' \
    --exclude='node_modules' \
    --exclude='.next' \
    --exclude='target' \
    --exclude='build' \
    --exclude='.gradle' \
    --exclude='.expo' \
    /home/ssb/Gold-Passport/ "$HOST:$TARGET_DIR/"

echo "=== 3. Building and Starting Application Containers ==="
$SSH "bash -s" << 'EOF'
set -e
cd ~/gold-passport
sudo docker compose -f docker-compose.prod.yml down --remove-orphans || true
sudo docker compose -f docker-compose.prod.yml up -d --build

echo "Waiting for containers to be healthy..."
sleep 10
sudo docker compose -f docker-compose.prod.yml ps
EOF

echo "=== 4. Setting Up Nginx Site for pmdgold.ssbsoft.com ==="
$SSH "bash -s" << 'EOF'
set -e

# Copy the nginx config (don't touch any existing configs)
sudo cp ~/gold-passport/scripts/nginx-pmdgold.conf /etc/nginx/sites-available/pmdgold.ssbsoft.com

# Enable the site (only if not already enabled)
if [ ! -L /etc/nginx/sites-enabled/pmdgold.ssbsoft.com ]; then
    sudo ln -s /etc/nginx/sites-available/pmdgold.ssbsoft.com /etc/nginx/sites-enabled/pmdgold.ssbsoft.com
    echo "Site enabled."
else
    echo "Site already enabled."
fi

# Test and reload nginx
sudo nginx -t
sudo systemctl reload nginx
echo "Nginx reloaded with pmdgold.ssbsoft.com config."
EOF

echo "=== 5. Setting Up SSL with Let's Encrypt ==="
$SSH "bash -s" << 'EOF'
set -e
# Only request cert if not already present
if [ ! -d /etc/letsencrypt/live/pmdgold.ssbsoft.com ]; then
    sudo certbot --nginx -d pmdgold.ssbsoft.com --non-interactive --agree-tos --email admin@ssbsoft.com --redirect
    echo "SSL certificate obtained and configured."
else
    echo "SSL certificate already exists. Reloading nginx..."
    sudo nginx -t && sudo systemctl reload nginx
fi
EOF

echo "=== 6. Setting Up Systemd Service ==="
$SSH "bash -s" << 'EOF'
set -e
# Install the systemd service for auto-start on reboot
sudo cp ~/gold-passport/scripts/goldpassport.service /etc/systemd/system/goldpassport.service
sudo systemctl daemon-reload
sudo systemctl enable goldpassport.service
echo "Systemd service enabled."
EOF

echo "=========================================================="
echo "Deployment Finished!"
echo ""
echo "Web URL:     https://pmdgold.ssbsoft.com"
echo "Login:       https://pmdgold.ssbsoft.com/login"
echo "API Swagger: https://pmdgold.ssbsoft.com/swagger-ui/index.html"
echo "=========================================================="
