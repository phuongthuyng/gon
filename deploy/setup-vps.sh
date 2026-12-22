#!/usr/bin/env bash
# One-time setup for a fresh Ubuntu 24.04 VPS (Hostinger, Oracle Cloud Always Free, or any plain Ubuntu).
# Run as root, or with sudo (Oracle's default user is "ubuntu"):
#   sudo bash setup-vps.sh "ssh-ed25519 AAAA... gon-deploy"
# Creates a "deploy" user that GitHub Actions logs in as, opens only ports 22/80/443,
# turns on automatic security updates, fail2ban and adds swap.
set -euo pipefail

if [ "$(id -u)" -ne 0 ]; then exec sudo bash "$0" "$@"; fi

DEPLOY_PUBKEY="${1:?Usage: bash setup-vps.sh \"<public SSH key for GitHub Actions>\"}"
APP_DIR=/opt/gon

echo "==> Updating packages"
export DEBIAN_FRONTEND=noninteractive
apt-get update -y
apt-get upgrade -y
apt-get install -y ca-certificates curl ufw fail2ban unattended-upgrades

if ! command -v docker >/dev/null 2>&1; then
  echo "==> Installing Docker"
  curl -fsSL https://get.docker.com | sh
fi
systemctl enable --now docker

echo "==> Creating deploy user"
id deploy >/dev/null 2>&1 || adduser --disabled-password --gecos "" deploy
usermod -aG docker deploy
install -d -m 700 -o deploy -g deploy /home/deploy/.ssh
touch /home/deploy/.ssh/authorized_keys
grep -qxF "$DEPLOY_PUBKEY" /home/deploy/.ssh/authorized_keys || echo "$DEPLOY_PUBKEY" >> /home/deploy/.ssh/authorized_keys
chown deploy:deploy /home/deploy/.ssh/authorized_keys
chmod 600 /home/deploy/.ssh/authorized_keys

install -d -o deploy -g deploy "$APP_DIR" "$APP_DIR/deploy" "$APP_DIR/backups"

ORACLE_RULES=/etc/iptables/rules.v4
if [ -f "$ORACLE_RULES" ] && grep -q -- "-A INPUT -j REJECT" "$ORACLE_RULES"; then
  # Oracle Cloud images ship their own iptables rules (everything but SSH is rejected) managed by
  # netfilter-persistent; enabling ufw on top of them breaks networking, so open 80/443 there instead.
  echo "==> Firewall (Oracle Cloud iptables: allow HTTP, HTTPS)"
  for rule in "-p tcp -m state --state NEW -m tcp --dport 80 -j ACCEPT" \
              "-p tcp -m state --state NEW -m tcp --dport 443 -j ACCEPT" \
              "-p udp -m udp --dport 443 -j ACCEPT"; do
    # shellcheck disable=SC2086
    if ! iptables -C INPUT $rule 2>/dev/null; then
      pos=$(iptables -L INPUT --line-numbers -n | awk '$2 == "REJECT" { print $1; exit }')
      iptables -I INPUT "${pos:-1}" $rule
    fi
    grep -qF -- "-A INPUT $rule" "$ORACLE_RULES" ||
      sed -i "0,/^-A INPUT -j REJECT/s//-A INPUT $rule\n&/" "$ORACLE_RULES"
  done
  echo "    Remember: also add ingress rules for TCP 80, 443 (and UDP 443) in the VCN security list."
else
  echo "==> Firewall (SSH, HTTP, HTTPS only)"
  ufw allow OpenSSH
  ufw allow 80/tcp
  ufw allow 443/tcp
  ufw allow 443/udp
  ufw --force enable
fi

echo "==> Automatic security updates + fail2ban"
dpkg-reconfigure -f noninteractive unattended-upgrades
systemctl enable --now fail2ban

if ! swapon --show | grep -q .; then
  echo "==> Adding 2G swap"
  fallocate -l 2G /swapfile
  chmod 600 /swapfile
  mkswap /swapfile
  swapon /swapfile
  echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

echo
echo "Done. GitHub Actions can now deploy to $APP_DIR as user 'deploy'."
