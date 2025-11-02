# Quick NetFlow Verification Guide

## Step-by-Step Verification

### Step 1: Run the Automated Verification Script

```bash
bash /app/scripts/verify_netflow.sh
```

This will check:
- ✅ NetFlow collector status
- ✅ Port 2055 listening
- ✅ Incoming packets
- ✅ Database records
- ✅ Firewall configuration

---

### Step 2: Manual Verification Methods

## Method 1: Check Web Interface (EASIEST)

1. **Login to IPDR System** at your web URL
2. **Navigate to "Live Monitoring"** (in the top menu)
3. **Enable "Auto-Refresh"** button (should turn green)
4. **Wait 5-10 seconds**

**Expected Result:**
- You should see rows appearing in the "Recent Traffic Flows" table
- New records will have a green highlight
- Each record shows: Timestamp, Source IP:Port, Destination IP:Port, Protocol, Bytes, Router

**If you see data:** ✅ **NetFlow is working!**
**If table is empty:** ❌ **Continue to next methods**

---

## Method 2: Check if Collector is Running

```bash
# Check if NetFlow collector process is running
ps aux | grep netflow_collector
```

**Expected Output:**
```
root     12345  python netflow_collector.py
```

**If not running:**
```bash
cd /app/backend
python netflow_collector.py
```

You should see:
```
NetFlow Collector started on 0.0.0.0:2055
Waiting for NetFlow packets from routers...
```

---

## Method 3: Check if Port is Listening

```bash
# Check if port 2055 is open
sudo netstat -ulnp | grep 2055
```

**Expected Output:**
```
udp  0  0  0.0.0.0:2055  0.0.0.0:*  12345/python
```

**If nothing shown:** Port is not listening, start the collector

---

## Method 4: Monitor Live Packets (10 seconds)

```bash
# Watch for incoming NetFlow packets
sudo tcpdump -i any udp port 2055 -n -c 10
```

**If working, you'll see:**
```
08:30:15.123456 IP 192.168.1.1.54321 > YOUR_SERVER_IP.2055: UDP, length 120
08:30:16.234567 IP 192.168.1.1.54321 > YOUR_SERVER_IP.2055: UDP, length 120
```

**If nothing appears after 10 seconds:**
- Router is not sending NetFlow
- Firewall is blocking packets
- Network connectivity issue

---

## Method 5: Check Collector Console Logs

If you started the collector in terminal, watch for logs like:

```
INFO - NetFlow v5 packet from ('192.168.1.1', 54321): 5 flows, seq 12345
INFO - Stored IPDR record: 192.168.1.100:54321 -> 8.8.8.8:443 (5000 bytes)
INFO - Stored IPDR record: 192.168.1.101:12345 -> 1.1.1.1:80 (10000 bytes)
```

**If you see these logs:** ✅ **NetFlow is working!**

---

## Method 6: Check Database Records

```bash
# Connect to MongoDB and count recent records (last 5 minutes)
mongosh mongodb://localhost:27017/sanghvi_ipdr --eval "
  db.ipdr_records.countDocuments({
    created_at: { \$gte: new Date(Date.now() - 5*60*1000).toISOString() }
  })
"
```

**Expected:** A number greater than 0

**View last 3 records:**
```bash
mongosh mongodb://localhost:27017/sanghvi_ipdr --eval "
  db.ipdr_records.find({}, {
    source_ip: 1,
    destination_ip: 1,
    source_port: 1,
    destination_port: 1,
    protocol: 1,
    total_bytes: 1,
    created_at: 1
  }).sort({created_at: -1}).limit(3).forEach(printjson)
"
```

**If you see records:** ✅ **NetFlow data is being stored!**

---

## Method 7: Check IPDR Records Page

1. Login to web interface
2. Go to **"IPDR Records"** page
3. Click **"Search"** without filters
4. Check if you see any records

**Expected:** You should see records with your router's data

---

## Troubleshooting No Data

### Issue 1: Collector Not Running

**Fix:**
```bash
cd /app/backend
python netflow_collector.py &
```

### Issue 2: Firewall Blocking

**Fix:**
```bash
# Allow UDP port 2055
sudo ufw allow 2055/udp

# Or with iptables
sudo iptables -A INPUT -p udp --dport 2055 -j ACCEPT
```

### Issue 3: Router Not Configured Correctly

**Verify on Router (Cisco):**
```cisco
# Check NetFlow export configuration
show ip flow export

# Should show:
# Destination: YOUR_SERVER_IP:2055
# Version: 5

# Check flow cache
show ip cache flow

# Should show active flows
```

**Check Router Can Reach Server:**
```cisco
ping YOUR_SERVER_IP
```

### Issue 4: Wrong Server IP in Router Config

**Double check router configuration has correct IP:**
```cisco
show running-config | include flow-export
```

Should show:
```
ip flow-export destination YOUR_ACTUAL_SERVER_IP 2055
```

### Issue 5: Network Path Issues

**From server, try to receive UDP on port 2055:**
```bash
# Listen for any UDP packet on 2055
nc -ul 2055
```

**From router or another machine, test sending:**
```bash
echo "test" | nc -u YOUR_SERVER_IP 2055
```

---

## Quick Diagnostics Summary

Run these commands in order:

```bash
# 1. Is collector running?
ps aux | grep netflow_collector

# 2. Is port open?
sudo netstat -ulnp | grep 2055

# 3. Any packets in last 10 seconds?
sudo timeout 10 tcpdump -i any udp port 2055 -c 5

# 4. Any records in database?
mongosh mongodb://localhost:27017/sanghvi_ipdr --eval "db.ipdr_records.countDocuments({})"

# 5. View latest records
mongosh mongodb://localhost:27017/sanghvi_ipdr --eval "db.ipdr_records.find().sort({created_at:-1}).limit(3)"
```

---

## Success Indicators

You know NetFlow is working when:

1. ✅ Collector process is running (`ps aux | grep netflow`)
2. ✅ Port 2055 shows LISTENING (`netstat -ulnp | grep 2055`)
3. ✅ Packets visible in tcpdump (`tcpdump -i any udp port 2055`)
4. ✅ Collector logs show "Stored IPDR record"
5. ✅ MongoDB has records (`db.ipdr_records.countDocuments({})`)
6. ✅ Web interface "Live Monitoring" shows flows
7. ✅ "IPDR Records" page shows data

---

## Expected Flow Rates

**Small network (< 10 devices):** 1-10 flows per minute
**Medium network (10-50 devices):** 10-100 flows per minute
**Large network (> 50 devices):** 100+ flows per minute

If you see flows coming in, even slowly, it's working!

---

## Getting Help

If nothing works after trying all methods:

1. **Check collector startup errors:**
   ```bash
   cd /app/backend
   python netflow_collector.py
   # Watch for any error messages
   ```

2. **Check router logs** for NetFlow export errors

3. **Verify router has route to server:**
   ```cisco
   show ip route YOUR_SERVER_IP
   ```

4. **Test basic connectivity:**
   ```bash
   # From server to router
   ping ROUTER_IP
   
   # From router to server
   ping SERVER_IP
   ```

5. **Check router NetFlow statistics:**
   ```cisco
   show ip flow export statistics
   # Should show packets sent > 0
   ```

---

## Need More Help?

Refer to:
- `/app/NETFLOW_SETUP_GUIDE.md` - Detailed router configuration
- `/app/TESTING_NETFLOW.md` - Testing procedures
- `/app/COMPLETE_FEATURES_GUIDE.md` - Full system documentation
