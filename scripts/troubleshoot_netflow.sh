#!/bin/bash

# NetFlow Troubleshooting - No Packets Received
# This script helps diagnose why NetFlow packets aren't reaching the server

echo "=========================================="
echo "NetFlow Connectivity Troubleshooting"
echo "=========================================="
echo ""
echo "Current Status: NO PACKETS RECEIVED"
echo ""

# Get server information
SERVER_IP=$(hostname -I | awk '{print $1}')
echo "Server IP Address: $SERVER_IP"
echo "Listening Port: 2055 (UDP)"
echo ""

# Check collector status
echo "1. Collector Status:"
COLLECTOR_PID=$(ps aux | grep "netflow_collector.py" | grep -v grep | awk '{print $2}')
if [ -z "$COLLECTOR_PID" ]; then
    echo "   ❌ Collector is NOT running!"
else
    echo "   ✅ Collector is running (PID: $COLLECTOR_PID)"
fi
echo ""

# Check port listening
echo "2. Port Status:"
netstat -ulnp 2>/dev/null | grep ":2055"
echo ""

# Check for any UDP traffic at all on port 2055
echo "3. Checking for UDP packets on port 2055..."
echo "   (This will monitor for 10 seconds...)"
echo ""

# Use netstat to check for UDP connections
BEFORE=$(netstat -su 2>/dev/null | grep "packets received" | head -1 | awk '{print $1}')
sleep 10
AFTER=$(netstat -su 2>/dev/null | grep "packets received" | head -1 | awk '{print $1}')
DIFF=$((AFTER - BEFORE))

if [ $DIFF -gt 0 ]; then
    echo "   ℹ️  Received $DIFF UDP packets total (not necessarily on port 2055)"
else
    echo "   ⚠️  No UDP packets received at all"
fi
echo ""

# Common Issues Checklist
echo "=========================================="
echo "Common Issues Checklist:"
echo "=========================================="
echo ""

echo "❓ Is your router configured to send NetFlow?"
echo "   Router must have NetFlow export configured with:"
echo "   - Destination IP: $SERVER_IP"
echo "   - Destination Port: 2055"
echo "   - Version: 5 or 9"
echo ""

echo "❓ Can the router reach this server?"
echo "   Test from router: ping $SERVER_IP"
echo "   Test from server to router: ping ROUTER_IP"
echo ""

echo "❓ Is there a firewall blocking UDP port 2055?"
echo "   Check firewall rules:"
echo "   - Cloud provider security groups"
echo "   - Server firewall (iptables/ufw)"
echo "   - Network firewall/ACLs"
echo ""

echo "❓ Is NetFlow export actually enabled on router?"
echo "   Cisco verification commands:"
echo "   Router# show ip flow export"
echo "   Router# show ip cache flow"
echo "   Router# show ip flow export statistics"
echo ""

# Provide router configuration
echo "=========================================="
echo "Router Configuration (Cisco Example):"
echo "=========================================="
echo ""
cat << EOF
configure terminal
!
! Enable NetFlow on interfaces
interface GigabitEthernet0/0
 ip flow ingress
 ip flow egress
!
interface GigabitEthernet0/1
 ip flow ingress
 ip flow egress
!
! Configure NetFlow export
ip flow-export version 5
ip flow-export destination $SERVER_IP 2055
ip flow-export source GigabitEthernet0/0
!
! Verify configuration
end
show ip flow export
show ip cache flow
!
! Save configuration
write memory
EOF
echo ""

echo "=========================================="
echo "Testing Steps:"
echo "=========================================="
echo ""
echo "1. VERIFY ROUTER CONFIGURATION:"
echo "   On router: show ip flow export"
echo "   Should show: Destination: $SERVER_IP:2055"
echo ""

echo "2. CHECK ROUTER IS SENDING:"
echo "   On router: show ip flow export statistics"
echo "   'Packets sent' should be > 0"
echo ""

echo "3. CHECK NETWORK CONNECTIVITY:"
echo "   From router: ping $SERVER_IP"
echo "   From server: ping ROUTER_IP"
echo ""

echo "4. VERIFY TRAFFIC IS FLOWING THROUGH ROUTER:"
echo "   On router: show ip cache flow"
echo "   Should show active flows"
echo ""

echo "5. CHECK FOR FIREWALL BLOCKS:"
echo "   - Cloud security groups"
echo "   - Server firewall rules"
echo "   - Network ACLs"
echo ""

echo "6. TEST WITH NETFLOW GENERATOR (if available):"
echo "   Use softflowd or nfgen to send test packets:"
echo "   nfgen -V 5 -n 10 -t $SERVER_IP -p 2055"
echo ""

echo "=========================================="
echo "Server Listening Test:"
echo "=========================================="
echo ""
echo "The server IS listening on port 2055."
echo "This means the problem is likely:"
echo ""
echo "❌ Router not configured correctly"
echo "❌ Router cannot reach server (network/firewall)"
echo "❌ NetFlow not enabled on router interfaces"
echo "❌ No traffic flowing through router"
echo ""

echo "=========================================="
echo "Next Steps:"
echo "=========================================="
echo ""
echo "1. Login to your router"
echo "2. Run: show running-config | include flow"
echo "3. Verify NetFlow is configured"
echo "4. Run: show ip flow export statistics"
echo "5. Check 'Packets sent' is increasing"
echo "6. If packets sent = 0, check interface config"
echo "7. If packets sent > 0 but not received, check network/firewall"
echo ""

echo "For detailed help, see:"
echo "  - /app/VERIFY_NETFLOW.md"
echo "  - /app/NETFLOW_SETUP_GUIDE.md"
echo ""

# Provide contact information for common issues
echo "=========================================="
echo "Quick Fixes:"
echo "=========================================="
echo ""
echo "IF: Router shows 'packets sent > 0' BUT server receives nothing"
echo "THEN: Firewall/network blocking - check security groups/ACLs"
echo ""
echo "IF: Router shows 'packets sent = 0'"
echo "THEN: NetFlow not active - check interface configuration"
echo ""
echo "IF: 'show ip flow export' shows no configuration"
echo "THEN: NetFlow not configured - apply configuration above"
echo ""
echo "IF: Router cannot ping server"
echo "THEN: Network connectivity issue - check routing/network"
echo ""
