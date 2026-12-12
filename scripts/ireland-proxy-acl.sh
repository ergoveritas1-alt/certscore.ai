#!/bin/bash
# Run via Systems Manager only on a confirmed fixed-origin host.
set -euo pipefail
config=/etc/squid/squid.conf
backup=/etc/squid/squid.conf.before-certscore-peer
test -f "$config" && test ! -L "$config"
systemctl is-active --quiet squid
grep -qx 'http_access allow vpcsrc' "$config"
grep -qx 'http_access deny nonpublic_v4' "$config"
grep -qx 'http_access deny nonpublic_v6' "$config"
grep -qx 'http_access deny all' "$config"
test "$(grep -c '^acl vpcsrc src ' "$config")" = 1
if grep -qF ' 10.243.0.0/24' "$config"; then
  echo "Already configured"
  exit 0
fi
grep -Eq '^acl vpcsrc src (172\.31\.0\.0/16|10\.241\.0\.0/16|172\.31\.240\.0/24)$' "$config"
test ! -e "$backup"
cp -p "$config" "$backup"
candidate=$(mktemp /etc/squid/peer.XXXXXX)
trap 'rm -f "$candidate"' EXIT
cp -p "$config" "$candidate"
sed -i '/^acl vpcsrc src /s|$| 10.243.0.0/24|' "$candidate"
squid -k parse -f "$candidate" >/dev/null 2>&1
mv "$candidate" "$config"
if ! (systemctl reload squid && sleep 2 && systemctl is-active --quiet squid); then
  cp -p "$backup" "$config"
  systemctl reload squid
  exit 1
fi
echo "Existing proxy sources preserved and peer scanner subnet added"
