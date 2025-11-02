#!/bin/bash

# NetFlow Verification Script for Sanghvi IPDR System
# This script helps verify if NetFlow data is being received

echo "=========================================="
echo "NetFlow Data Reception Verification"
echo "=========================================="
echo ""

# 1. Check if NetFlow collector is running
echo "1. Checking if NetFlow collector is running..."
COLLECTOR_PID=$(ps aux | grep "netflow_collector.py" | grep -v grep | awk '{print $2}')

if [ -z "$COLLECTOR_PID" ]; then
    echo "   ❌ NetFlow collector is NOT running!"
    echo "   Start it with: cd /app/backend && python netflow_collector.py"
    echo ""
else
    echo "   ✅ NetFlow collector is running (PID: $COLLECTOR_PID)"
    echo ""
fi

# 2. Check if port 2055 is listening
echo "2. Checking if port 2055 is open and listening..."
PORT_CHECK=$(netstat -ulnp 2>/dev/null | grep ":2055" | wc -l)

if [ "$PORT_CHECK" -eq 0 ]; then
    echo "   ❌ Port 2055 is NOT listening!"
    echo "   Make sure NetFlow collector is running"
    echo ""
else
    echo "   ✅ Port 2055 is listening for NetFlow packets"
    netstat -ulnp 2>/dev/null | grep ":2055"
    echo ""
fi

# 3. Monitor UDP packets on port 2055 (last 10 seconds)
echo "3. Checking for incoming NetFlow packets (monitoring for 10 seconds)..."
echo "   Watching UDP port 2055..."
PACKET_COUNT=$(timeout 10 tcpdump -i any udp port 2055 -c 10 -n 2>/dev/null | wc -l)

if [ "$PACKET_COUNT" -gt 0 ]; then
    echo "   ✅ Received $PACKET_COUNT NetFlow packets in last 10 seconds!"
    echo ""
else
    echo "   ❌ No NetFlow packets received in last 10 seconds"
    echo "   This could mean:"
    echo "      - Router is not configured correctly"
    echo "      - Firewall is blocking UDP port 2055"
    echo "      - Network connectivity issue"
    echo ""
fi

# 4. Check NetFlow collector logs
echo "4. Checking NetFlow collector logs (last 20 lines)..."
if [ -f "/var/log/netflow_collector.log" ]; then
    echo "   Last 20 log entries:"
    tail -n 20 /var/log/netflow_collector.log
    echo ""
elif [ ! -z "$COLLECTOR_PID" ]; then
    echo "   Collector is running but logs not in /var/log/"
    echo "   Check console output where collector was started"
    echo ""
else
    echo "   ❌ No collector logs found"
    echo ""
fi

# 5. Check MongoDB for recent IPDR records
echo "5. Checking MongoDB for recent IPDR records (last 5 minutes)..."
FIVE_MIN_AGO=$(date -u -d '5 minutes ago' '+%Y-%m-%dT%H:%M:%S')

RECENT_COUNT=$(mongosh mongodb://localhost:27017/sanghvi_ipdr --quiet --eval "
db.ipdr_records.countDocuments({
  created_at: { \$gte: '${FIVE_MIN_AGO}' }
})
" 2>/dev/null)

if [ ! -z "$RECENT_COUNT" ] && [ "$RECENT_COUNT" -gt 0 ]; then
    echo "   ✅ Found $RECENT_COUNT new IPDR records in last 5 minutes!"
    echo ""
    echo "   Last 3 records:"
    mongosh mongodb://localhost:27017/sanghvi_ipdr --quiet --eval "
    db.ipdr_records.find({}, {
      source_ip: 1, 
      destination_ip: 1, 
      protocol: 1, 
      total_bytes: 1, 
      created_at: 1,
      _id: 0
    }).sort({created_at: -1}).limit(3).forEach(printjson)
    " 2>/dev/null
    echo ""
else
    echo "   ❌ No new IPDR records found in last 5 minutes"
    echo ""
fi

# 6. Check firewall rules
echo "6. Checking firewall rules for port 2055..."
UFW_STATUS=$(sudo ufw status 2>/dev/null | grep 2055)
if [ ! -z "$UFW_STATUS" ]; then
    echo "   UFW firewall rules:"
    echo "$UFW_STATUS"
    echo ""
else
    echo "   Checking iptables..."
    IPTABLES_RULES=$(sudo iptables -L INPUT -n 2>/dev/null | grep 2055)
    if [ ! -z "$IPTABLES_RULES" ]; then
        echo "   iptables rules found:"
        echo "$IPTABLES_RULES"
        echo ""
    else
        echo "   ⚠️  No specific firewall rules found for port 2055"
        echo "   Consider adding: sudo ufw allow 2055/udp"
        echo ""
    fi
fi

# Summary
echo "=========================================="
echo "Summary & Recommendations"
echo "=========================================="
echo ""

if [ ! -z "$COLLECTOR_PID" ] && [ "$PORT_CHECK" -gt 0 ]; then
    echo "✅ NetFlow collector is properly running and listening"
else
    echo "❌ Start NetFlow collector: cd /app/backend && python netflow_collector.py"
fi

if [ "$PACKET_COUNT" -gt 0 ]; then
    echo "✅ NetFlow packets are being received from router"
else
    echo "❌ No NetFlow packets detected - check router configuration"
fi

if [ ! -z "$RECENT_COUNT" ] && [ "$RECENT_COUNT" -gt 0 ]; then
    echo "✅ IPDR records are being created successfully"
    echo ""
    echo "🎉 Your NetFlow integration is WORKING!"
    echo "   View live data at: Live Monitoring page in web interface"
else
    echo "❌ No new IPDR records - data is not being stored"
fi

echo ""
echo "=========================================="
echo "Next Steps:"
echo "=========================================="
echo "1. Login to IPDR web interface"
echo "2. Go to 'Live Monitoring' page"
echo "3. Enable 'Auto-Refresh'"
echo "4. You should see flows appearing in real-time"
echo ""
echo "For detailed troubleshooting, see:"
echo "  - /app/NETFLOW_SETUP_GUIDE.md"
echo "  - /app/TESTING_NETFLOW.md"
echo ""
