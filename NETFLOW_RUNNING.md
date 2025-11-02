# NetFlow Collector - Quick Command Reference

## ✅ NetFlow Collector is RUNNING!

The NetFlow collector service is currently active and listening for traffic from your router.

### Current Status
- **Collector Process:** ✓ Running (PID: 3281)
- **Listening Port:** UDP 2055
- **Status:** ACTIVE
- **Log File:** `/var/log/netflow_collector.log`

---

## Quick Commands

### Check Collector Status
```bash
# Check if process is running
ps aux | grep netflow_collector | grep -v grep

# Check if port is listening
sudo netstat -ulnp | grep 2055
```

### View Live Logs
```bash
# Watch logs in real-time
tail -f /var/log/netflow_collector.log

# View last 50 lines
tail -n 50 /var/log/netflow_collector.log
```

### Stop Collector
```bash
# Find and kill the process
pkill -f netflow_collector.py
```

### Start Collector
```bash
# Start in background
cd /app/backend
nohup python netflow_collector.py > /var/log/netflow_collector.log 2>&1 &

# Or start in foreground (to see logs directly)
cd /app/backend
python netflow_collector.py
```

### Restart Collector
```bash
# Stop and start
pkill -f netflow_collector.py && cd /app/backend && nohup python netflow_collector.py > /var/log/netflow_collector.log 2>&1 &
```

---

## Monitor NetFlow Traffic

### Watch Incoming Packets (10 seconds)
```bash
sudo tcpdump -i any udp port 2055 -n -c 10
```

### Count Packets (30 seconds)
```bash
sudo timeout 30 tcpdump -i any udp port 2055 -n | wc -l
```

### Detailed Packet View
```bash
sudo tcpdump -i any udp port 2055 -vv -X
```

---

## Check Database Records

### Count Total Records
```bash
mongosh mongodb://localhost:27017/sanghvi_ipdr --eval "db.ipdr_records.countDocuments({})"
```

### View Latest 5 Records
```bash
mongosh mongodb://localhost:27017/sanghvi_ipdr --eval "
db.ipdr_records.find({}, {
  source_ip: 1, 
  destination_ip: 1, 
  protocol: 1, 
  total_bytes: 1, 
  created_at: 1
}).sort({created_at: -1}).limit(5).forEach(printjson)
"
```

### Count Records in Last Hour
```bash
ONE_HOUR_AGO=$(date -u -d '1 hour ago' '+%Y-%m-%dT%H:%M:%S')
mongosh mongodb://localhost:27017/sanghvi_ipdr --eval "
db.ipdr_records.countDocuments({
  created_at: { \$gte: '${ONE_HOUR_AGO}' }
})
"
```

---

## Web Interface

### View Live Data
1. **Login** to IPDR system at your URL
2. Click **"Live Monitoring"** in the menu
3. Enable **"Auto-Refresh"** (green button)
4. Watch flows appear in real-time

### Check Collector Status in Web
- The **"NetFlow Collector Status"** section shows:
  - ✓ Collector: Running/Stopped
  - ✓ Port Status: Listening/Closed
  - ✓ Last 5 Minutes: Flow count
  - ✓ Total Records: All-time count
  - 🟢 ACTIVE indicator (green = working)

---

## Router Configuration

### Your router should be configured to send NetFlow to:
- **IP Address:** Your IPDR server IP
- **Port:** 2055 (UDP)
- **Version:** NetFlow v5 or v9

### Cisco Router - Verify Configuration
```cisco
# Check NetFlow export settings
show ip flow export

# Should display:
# Destination: YOUR_SERVER_IP:2055
# Version: 5

# Check active flows
show ip cache flow

# Check export statistics  
show ip flow export statistics
```

### Cisco Router - Basic Commands
```cisco
# Enable NetFlow on interface
interface GigabitEthernet0/0
 ip flow ingress
 ip flow egress

# Configure export
ip flow-export version 5
ip flow-export destination YOUR_SERVER_IP 2055
ip flow-export source GigabitEthernet0/0

# Save configuration
write memory
```

---

## Troubleshooting

### No Flows Appearing?

**1. Check router is sending:**
```cisco
# On router
show ip flow export statistics
# Should show: Packets sent > 0
```

**2. Test network connectivity:**
```bash
# From server, ping router
ping ROUTER_IP

# From router, ping server
ping SERVER_IP
```

**3. Monitor packets on server:**
```bash
# Watch for ANY UDP traffic on port 2055
sudo tcpdump -i any udp port 2055 -n
# Press Ctrl+C after 30 seconds
# If you see packets = router is sending
# If no packets = router not sending or blocked
```

**4. Check collector is receiving:**
```bash
# Watch collector logs live
tail -f /var/log/netflow_collector.log
# Should see: "NetFlow v5 packet from (ROUTER_IP, port)"
```

**5. Check database is being updated:**
```bash
# Count records from last minute
mongosh mongodb://localhost:27017/sanghvi_ipdr --eval "
db.ipdr_records.countDocuments({
  created_at: { \$gte: new Date(Date.now() - 60000).toISOString() }
})
"
```

---

## Automated Verification

### Run Complete Verification
```bash
bash /app/scripts/verify_netflow.sh
```

This automated script checks:
- ✓ Collector process status
- ✓ Port listening status
- ✓ Incoming packet detection
- ✓ Database records
- ✓ Firewall configuration
- ✓ Provides troubleshooting recommendations

---

## Expected Behavior When Working

### Collector Logs Should Show:
```
INFO - NetFlow Collector started on 0.0.0.0:2055
INFO - Waiting for NetFlow packets from routers...
INFO - NetFlow v5 packet from ('192.168.1.1', 54321): 10 flows, seq 12345
INFO - Stored IPDR record: 192.168.1.100:54321 -> 8.8.8.8:443 (5000 bytes, 2.5s)
INFO - Stored IPDR record: 192.168.1.101:12345 -> 1.1.1.1:80 (10000 bytes, 1.2s)
```

### Web Interface Should Show:
- 🟢 **ACTIVE** status with green indicator
- ✓ **Collector: Running** with PID number
- ✓ **Port Status: Listening** on UDP 2055
- **Last 5 Minutes:** Number increasing
- **Recent Traffic Flows** table populating with new rows

---

## Performance Monitoring

### Check Collector Performance
```bash
# CPU and memory usage
ps aux | grep netflow_collector

# Network statistics
watch -n 1 'netstat -s | grep "packet received"'
```

### Database Size
```bash
mongosh mongodb://localhost:27017/sanghvi_ipdr --eval "db.stats()"
```

---

## Need Help?

1. **Run verification script:** `bash /app/scripts/verify_netflow.sh`
2. **Check documentation:** `/app/VERIFY_NETFLOW.md`
3. **View setup guide:** `/app/NETFLOW_SETUP_GUIDE.md`
4. **Testing procedures:** `/app/TESTING_NETFLOW.md`

---

**Current Time:** $(date)
**Collector Status:** RUNNING ✓
**Ready to receive NetFlow data from your router!**
