#!/usr/bin/env bash
# Chạy một lần trên VPS Ubuntu
set -e
sudo apt update
sudo apt install -y git tmux python3 curl nodejs npm
sudo npm install -g @openai/codex
curl -fsSL https://antigravity.google/cli/install.sh | bash
grep -q '.local/bin' ~/.bashrc || echo 'export PATH="$HOME/.local/bin:$PATH"' >> ~/.bashrc
git config --global user.name >/dev/null || git config --global user.name "Agent Desk VPS"
git config --global user.email >/dev/null || git config --global user.email "vps@agentdesk.local"
