#!/usr/bin/env bash
set -euo pipefail
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$SCRIPT_DIR/.env"

DROPLET_ID="${1:-${DROPLET_ID:-}}"
: "${DROPLET_ID:?DROPLET_ID not supplied. Use: ./mainmenu.sh  or  ./droplet.sh <DROPLET_ID>}"

droplet_status() {
  echo "[DROPLET] Get status of droplet $DROPLET_ID"
  response=$(curl -X GET \
    -H "Content-Type: application/json" \
    -H "Authorization: Bearer $DIGITALOCEAN_TOKEN" \
    "https://api.digitalocean.com/v2/droplets/$DROPLET_ID")
  echo "$response" | jq -r '.droplet | "ID: \(.id) | Name: \(.name) | Status:\(.status) | Memory: \(.memory)MB | vCPUs: \(.vcpus) | Disk: \(.disk)GB"' 

  read -n1 -rsp $'Done. Press any key…'
}

droplet_status_creation_await() {
  echo "[DROPLET] Polling status for droplet $DROPLET_ID every 5 seconds…"

  while :; do
    response=$(curl -sS -X GET \
      -H "Content-Type: application/json" \
      -H "Authorization: Bearer $DIGITALOCEAN_TOKEN" \
      "https://api.digitalocean.com/v2/droplets/$DROPLET_ID")

    # Current status value
    status=$(echo "$response" | jq -r '.droplet.status')

    # Pretty-print the main droplet fields
    echo "$response" | jq -r \
      '.droplet
       | "ID: \(.id)  |  Name: \(.name)  |  Status: \(.status)  |  Memory: \(.memory) MB  |  vCPUs: \(.vcpus)  |  Disk: \(.disk) GB"'

    # Exit once the droplet is no longer in the "new" state
    [[ "$status" != "new" ]] && break

    sleep 5
  done

  echo "[DROPLET] Finished: status is now \"$status\""
}

droplet_ssh_selection() {
  echo "[SSH] $DROPLET_ID → List available ips..."
  response=$(curl -X GET \
    -H "Content-Type: application/json" \
    -H "Authorization: Bearer $DIGITALOCEAN_TOKEN" \
    "https://api.digitalocean.com/v2/droplets/$DROPLET_ID")
  echo $response | jq
  ips=$(echo "$response" | jq -r '.droplet.networks.v4[] | select(.type=="public") | .ip_address')


  echo -e "\nAvailable public IPs:"
  echo "$ips" | nl -w2 -s') '
  echo -e $'Select ip index to connect to or go [Bb]ack.'
  read -rp "> " choice

  if [[ "$choice" =~ ^[bB]$ ]]; then
      return
  fi

  SSH_IP=$(echo "$ips" | sed -n "$((choice))p")
  open_ssh_to_ip "$SSH_IP"
}

droplet_ssh() {
  echo "[SSH] $DROPLET_ID → fetching public IP…"

  # Get droplet info
  response=$(curl -s -X GET \
    -H "Content-Type: application/json" \
    -H "Authorization: Bearer $DIGITALOCEAN_TOKEN" \
    "https://api.digitalocean.com/v2/droplets/$DROPLET_ID")

  # Extract first public IPv4
  SSH_IP=$(echo "$response" | jq -r '.droplet.networks.v4[] | select(.type=="public") | .ip_address' | head -n1)

  if [[ -z "$SSH_IP" ]]; then
    echo "No IP available"
    return 1
  fi
  
  open_ssh_to_ip "$SSH_IP"
}

droplet_ssh_script() {
  local script="$1"
  echo "[SSH] $DROPLET_ID → fetching public IP…"

  # Get droplet info
  response=$(curl -s -X GET \
    -H "Content-Type: application/json" \
    -H "Authorization: Bearer $DIGITALOCEAN_TOKEN" \
    "https://api.digitalocean.com/v2/droplets/$DROPLET_ID")

  # Extract first public IPv4
  SSH_IP=$(echo "$response" | jq -r '.droplet.networks.v4[] | select(.type=="public") | .ip_address' | head -n1)

  if [[ -z "$SSH_IP" ]]; then
    echo "No IP available"
    return 1
  fi
  
  open_ssh_to_ip_script "$SSH_IP" "$script"
}

open_ssh_to_ip()
{
  local ip="$1"
  echo "SSH Connecting to: $ip"
  ssh -i "$SSH_KEY_PATH" -p "$SSH_PORT" "$SSH_USER@$ip" -o StrictHostKeyChecking=accept-new
  read -n1 -rsp $'Done. Press any key…'
}

open_ssh_to_ip_script()
{
  local ip="$1"
  local script="$2"
  echo "SSH Connecting to: $ip"
  ssh -i "$SSH_KEY_PATH" -p "$SSH_PORT" "$SSH_USER@$ip" -o StrictHostKeyChecking=accept-new \
    'bash -s' < "$script"
  read -n1 -rsp $'Done. Press any key…'
}

# -----------------------------------------------------------------------------
# delete_droplet <droplet_id>
# -----------------------------------------------------------------------------
# Deletes a DigitalOcean droplet by ID and reports the outcome.
# Arguments:
# $1 – Droplet ID to delete
# -----------------------------------------------------------------------------
droplet_destroy() {
    local id="$DROPLET_ID"
    
    if [ -z "$id" ]; then
        echo -e "${RED}[delete_droplet] No droplet ID supplied.${NC}"
        return 1
    fi

    if [ -z "$DIGITALOCEAN_TOKEN" ]; then
        echo -e "${RED}[delete_droplet] DIGITALOCEAN_TOKEN is not set.${NC}"
        return 1
    fi

    echo -e "${YELLOW}Deleting droplet ID: $id ...${NC}"

    local http_status
    http_status=$(curl -s -o /dev/null -w "%{http_code}" \
        -X DELETE \
        -H "Content-Type: application/json" \
        -H "Authorization: Bearer $DIGITALOCEAN_TOKEN" \
        "https://api.digitalocean.com/v2/droplets/$id")

    # A successful deletion returns HTTP 204 No Content.
    if [[ "$http_status" == "204" ]]; then
        echo -e "${GREEN}Droplet $id deleted successfully.${NC}"
    else
        echo -e "${RED}Failed to delete droplet $id (HTTP $http_status).${NC}"
        return 1
    fi
}

device_menu() {
  while true; do
    clear
    cat <<EOF
=======  DROPLET: $DROPLET_ID  =======
1) Get Droplet Status
2) Await the Droplet creation completion.
3) SSH to Droplet
4) SSH to Droplet and run script 
5) SSH to Droplet and copy folder
6) Destroy Droplet.
b) <- Back
====================================
EOF
    read -rp "Choose action: " act
    case "$act" in
      1) droplet_status ;;
      2) droplet_status_creation_await;;
      3) droplet_ssh ;;
      4) droplet_ssh_script "remote-intialization.sh" ;;
      5) droplet_ssh_copy "../dist" "/var/www/";;
      6) droplet_destroy ;;
      b|B) break ;;
      *) echo "Unknown"; sleep 1 ;;
    esac
  done
}


droplet_ssh_copy() {
  local src="$1"          # local folder you want to send (e.g. ./dist/)
  local dest="$2"         # remote path (e.g. /var/www/)

  echo "[SSH] $DROPLET_ID → fetching public IP…"

  # Get droplet info
  response=$(curl -s -X GET \
    -H "Content-Type: application/json" \
    -H "Authorization: Bearer $DIGITALOCEAN_TOKEN" \
    "https://api.digitalocean.com/v2/droplets/$DROPLET_ID")

  # Extract first public IPv4
  SSH_IP=$(echo "$response" | jq -r '.droplet.networks.v4[] | select(.type=="public") | .ip_address' | head -n1)

  if [[ -z "$SSH_IP" ]]; then
    echo "No IP available"
    return 1
  fi
  
  copy_folder_and_install "$SSH_IP" "$src" "$dest"
}

copy_folder_to_ip()
{
  local ip="$1"           # target host or IP
  local src="$2"          # local folder you want to send (e.g. "../dist")
  local dest="$3"         # remote path (e.g. "/var/www/")

  # Safety checks
  if [[ -z "$ip" || -z "$src" || -z "$dest" ]]; then
    echo "Usage: copy_folder_to_ip <ip> <local_folder> <remote_dest>"
    return 1
  fi
  if [[ ! -d "$src" ]]; then
    echo "Local folder '$src' does not exist"; return 1
  fi

  echo "Deleting any existing '$dest' on $ip..."
  ssh -i "$SSH_KEY_PATH" -p "$SSH_PORT" -o StrictHostKeyChecking=accept-new \
      "$SSH_USER@$ip" "rm -rf '$dest' && mkdir -p \"\$(dirname '$dest')\""

  echo "Copying '$src' → $SSH_USER@$ip:$dest"
  rsync -avz \
        -e "ssh -i \"$SSH_KEY_PATH\" -p \"$SSH_PORT\" -o StrictHostKeyChecking=accept-new" \
        --progress "$src" "$SSH_USER@$ip:$dest"

  read -n1 -rsp $'Done. Press any key…'
}

copy_folder_and_install()
{
  local ip="$1"           # target host or IP
  local src="$2"          # local folder you want to send (e.g. "../dist")
  local dest="$3"         # remote path (e.g. "/var/www/")

  copy_folder_to_ip "$ip" "$src" "$dest"

  # ── Run install.sh remotely ─────────────────────────────────────────────────
  local remote_dir
  if [[ "$src" == */ ]]; then
    remote_dir="${dest%/}"            # strip possible trailing slash
  else
    remote_dir="${dest%/}/$(basename "$src")"
  fi

  echo "Running install.sh on $ip in $dest"
  ssh -i "$SSH_KEY_PATH" -p "$SSH_PORT" -o StrictHostKeyChecking=accept-new \
      "$SSH_USER@$ip" "
    set -e
    cd \"$remote_dir\"
    if [[ ! -x install.sh ]]; then
      chmod +x install.sh
    fi
    ./install.sh
  " || { echo 'Remote install.sh failed'; return 1; }
}

device_menu
