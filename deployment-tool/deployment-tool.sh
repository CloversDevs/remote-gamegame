#!/usr/bin/env bash
set -euo pipefail
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$SCRIPT_DIR/.env"

# =============================
#  Color Definitions
# =============================
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[0;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# =============================
#  List Digital Ocen Droplets
# =============================
list_droplets() {
    echo -e "${GREEN}Fetching droplets from DigitalOcean API...${NC}"
    response=$(curl -s -X GET \
        -H "Content-Type: application/json" \
        -H "Authorization: Bearer $DIGITALOCEAN_TOKEN" \
        "https://api.digitalocean.com/v2/droplets?page=1&per_page=100")

    echo -e "\n${YELLOW}Available Droplets:${NC} $(echo "$response" | jq '.droplets | length')"
    echo "$response" | jq -r '.droplets[] | "ID: \(.id) | Name: \(.name) | Status:\(.status) | Memory: \(.memory)MB | vCPUs: \(.vcpus) | Disk: \(.disk)GB"' \
        | nl -w2 -s') '

    while true; do
        echo -e "\nChoose a droplet by number [rR]aw response or [bB]ack:"
        read -rp "> " choice

        if [[ "$choice" =~ ^[bB]$ ]]; then
            break
        fi

        if [[ "$choice" =~ ^[rR]$ ]]; then
            echo "$response" | jq
            continue
        fi

        DROPLET_ID=$(echo "$response" | jq -r ".droplets[$((choice-1))].id")

        if [[ -z "$DROPLET_ID" || "$DROPLET_ID" == "null" ]]; then
            echo "Invalid choice. Returning."
            sleep 1
            continue
        fi

        export DROPLET_ID
        bash "$SCRIPT_DIR/droplet.sh"
        break
    done

}

create_droplet_tiny()
{
    echo -e "${GREEN}Creating a small droplet on DigitalOcean...${NC}"
    response=$(curl -X POST -H 'Content-Type: application/json' \
    -H 'Authorization: Bearer '$DIGITALOCEAN_TOKEN'' \
    -d '{"name":"ubuntu-s-1vcpu-512mb-10gb-sfo3-01",
        "size":"s-1vcpu-512mb-10gb",
        "region":"sfo3",
        "image":"ubuntu-25-04-x64",
        "ssh_keys":["'"$SSH_KEY_FINGERPRINT"'"],
        "vpc_uuid":"83028ef3-b016-431c-b66b-44807db2f065"}' \
        "https://api.digitalocean.com/v2/droplets")
    echo "$response" | jq
    read -n1 -rsp $'Done. Press any key…'
}

create_droplet_medium() {
    echo -e "${GREEN}Creating a medium droplet on DigitalOcean...${NC}"
    response=$(curl -X POST -H 'Content-Type: application/json' \
        -H "Authorization: Bearer $DIGITALOCEAN_TOKEN" \
        -d '{"name":"ubuntu-s-1vcpu-2gb-sfo3-01",
            "size":"s-1vcpu-2gb",
            "region":"sfo3",
            "image":"ubuntu-25-04-x64",
            "ssh_keys":["'"$SSH_KEY_FINGERPRINT"'"],
            "vpc_uuid":"83028ef3-b016-431c-b66b-44807db2f065"}' \
        "https://api.digitalocean.com/v2/droplets")
    echo "$response" | jq
    read -n1 -rsp $'Done. Press any key…'
}

create_droplet() {
  while true; do
    clear
    cat <<EOF
=======  CREATE DROPLET  =======
1) Create Small Droplet
2) Create Medium Droplet
b) <- Back
====================================
EOF
    read -rp "Choose action: " act
    case "$act" in
      1) create_droplet_tiny ;;
      2) create_droplet_medium ;;
      b|B) break ;;
      *) echo "Unknown"; sleep 1 ;;
    esac
  done
}

query_keys()
{
    response=$(curl -X GET \
        -H "Content-Type: application/json" \
        -H "Authorization: Bearer $DIGITALOCEAN_TOKEN" \
        "https://api.digitalocean.com/v2/account/keys")
    echo "$response"

    read -n1 -rsp $'Done. Press any key…'
}


main_menu() {
  while true; do
    clear
    cat <<EOF
==========  MAIN MENU  ==========
1) List droplets
2) Create new droplet
3) Query SSH keys
q) Quit
=================================
EOF
    read -rp "Select option: " choice
    case "$choice" in
      1) list_droplets ;; 
      2) create_droplet ;; 
      3) query_keys ;;
      q|Q) exit 0 ;;
      *) echo "Invalid"; sleep 1 ;;
    esac
  done
}

main_menu