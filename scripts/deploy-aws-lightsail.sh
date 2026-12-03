#!/usr/bin/env bash
set -e

KEY="/home/ssb/Skillsort-AWS-Pem-Key/LightsailDefaultKey-ap-south-1.pem"
HOST="ubuntu@13.200.119.156"
TARGET_DIR="~/gold-passport"

echo "=== 1. Checking SSH Connection ==="
chmod 400 "$KEY"
ssh -i "$KEY" -o StrictHostKeyChecking=no "$HOST" "echo 'Connected successfully to Lightsail server!'"

echo "=== 2. Setting up Server Prerequisites (Docker, Swap) ==="
ssh -i "$KEY" -o StrictHostKeyChecking=no "$HOST" "bash -s" << 'EOF'
set -e
# Create 4GB Swap file if not present (prevents Out of Memory during container build)
if [ $(swapon --show | wc -l) -le 0 ]; then
    echo "Creating 4GB swap space..."
    sudo fallocate -l 4G /swapfile
    sudo chmod 600 /swapfile
    sudo mkswap /swapfile
    sudo swapon /swapfile
    echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
    echo "Swap created successfully."
else
    echo "Swap is already active."
fi

# Install Docker and Docker Compose plugin if not installed
if ! command -v docker &> /dev/null; then
    echo "Installing Docker..."
    sudo apt-get install -y --no-upgrade docker.io docker-compose-v2
    sudo systemctl enable --now docker
    sudo usermod -aG docker ubuntu
    echo "Docker installed successfully."
else
    echo "Docker is already installed."
fi
EOF

echo "=== 3. Syncing Application Code to Server ==="
ssh -i "$KEY" -o StrictHostKeyChecking=no "$HOST" "mkdir -p $TARGET_DIR"
rsync -avz -e "ssh -i $KEY -o StrictHostKeyChecking=no" \
    --exclude='.git' \
    --exclude='node_modules' \
    --exclude='.next' \
    --exclude='target' \
    --exclude='build' \
    --exclude='.gradle' \
    /home/ssb/Gold-Passport/ "$HOST:$TARGET_DIR/"

echo "=== 4. Building and Starting Application Containers ==="
ssh -i "$KEY" -o StrictHostKeyChecking=no "$HOST" "bash -s" << 'EOF'
set -e
cd ~/gold-passport
# Run docker compose using sudo (or docker group)
sudo docker compose -f docker-compose.prod.yml down --remove-orphans || true
sudo docker compose -f docker-compose.prod.yml up -d --build

echo "=== Deployment Status ==="
sudo docker compose -f docker-compose.prod.yml ps
EOF

echo "=========================================================="
echo "Deployment Finished!"
echo "If Nginx is configured, access via standard Port 80:"
echo "Web URL:     http://13.200.119.156"
echo "Login:       http://13.200.119.156/login"
echo "API Swagger: http://13.200.119.156/swagger-ui/index.html"
echo "=========================================================="
