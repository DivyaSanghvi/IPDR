# MikroTik NetFlow Configuration for Sanghvi IPDR System

## Your Server Details

**Destination IP Address:** 10.64.131.92
**Destination Port:** 2055 (UDP)
**NetFlow Version:** 5 or 9

---

## Complete MikroTik Configuration

### Method 1: Via Terminal/SSH

```routeros
# Enable Traffic Flow
/ip traffic-flow
set enabled=yes
set interfaces=all
set cache-entries=16k
set active-flow-timeout=30m
set inactive-flow-timeout=15s

# Configure NetFlow Target
/ip traffic-flow target
add address=10.64.131.92:2055 version=5

# Verify configuration
/ip traffic-flow print
/ip traffic-flow target print
```

### Method 2: Via WebFig/WinBox GUI

1. **Go to IP > Traffic Flow**
   - Enable: ✓ (checked)
   - Interfaces: select your WAN/LAN interfaces (or leave as "all")
   - Cache Entries: 16384
   - Active Flow Timeout: 00:30:00
   - Inactive Flow Timeout: 00:00:15

2. **Go to IP > Traffic Flow > Targets**
   - Click **[+]** to add new target
   - Address: `10.64.131.92`
   - Port: `2055`
   - Version: `5` (or 9)
   - Click **OK**

---

## Step-by-Step Configuration

### Step 1: Connect to MikroTik
```bash
# Via SSH
ssh admin@YOUR_MIKROTIK_IP

# Or use WinBox GUI
```

### Step 2: Enable Traffic Flow
```routeros
/ip traffic-flow
set enabled=yes
```

### Step 3: Select Interfaces
```routeros
# To monitor all interfaces
/ip traffic-flow set interfaces=all

# Or specific interfaces
/ip traffic-flow set interfaces=ether1,ether2,bridge1
```

### Step 4: Add Target Server
```routeros
/ip traffic-flow target
add address=10.64.131.92:2055 version=5
```

### Step 5: Verify Configuration
```routeros
/ip traffic-flow print

# Should show:
#          enabled: yes
#       interfaces: all (or your selected interfaces)
#    cache-entries: 16384
```

```routeros
/ip traffic-flow target print

# Should show:
# 0  address=10.64.131.92:2055 version=5
```

---

## Verification Commands

### Check if Traffic Flow is Collecting Data
```routeros
/ip traffic-flow print

# Look for:
# enabled: yes
```

### Check Target Configuration
```routeros
/ip traffic-flow target print detail

# Should show:
# 0  address=10.64.131.92
#    port=2055
#    version=5
#    v9-template-refresh=20
#    v9-template-timeout=30m
```

### Test Network Connectivity
```routeros
# Ping the IPDR server
/ping 10.64.131.92 count=5

# Should show successful replies
```

---

## Common MikroTik Issues & Solutions

### Issue 1: "No packets being sent"

**Cause:** Traffic Flow not enabled or no traffic on interfaces

**Solution:**
```routeros
# Verify enabled
/ip traffic-flow print

# Check if there's traffic
/interface print stats

# Make sure interfaces have traffic
```

### Issue 2: "Destination unreachable"

**Cause:** Network/firewall blocking

**Solution:**
```routeros
# Test connectivity
/ping 10.64.131.92

# If ping fails, check routing
/ip route print

# Check if firewall is blocking
/ip firewall filter print
```

### Issue 3: "No flows being exported"

**Cause:** No active traffic or flow timeout too long

**Solution:**
```routeros
# Reduce flow timeout for testing
/ip traffic-flow set active-flow-timeout=1m inactive-flow-timeout=15s

# Generate some traffic
/ping 8.8.8.8 count=100

# Wait 15-60 seconds, then check server
```

### Issue 4: "Target not sending"

**Cause:** Wrong IP or port

**Solution:**
```routeros
# Remove existing target
/ip traffic-flow target remove 0

# Add correct target
/ip traffic-flow target add address=10.64.131.92:2055 version=5

# Verify
/ip traffic-flow target print
```

---

## MikroTik-Specific Notes

### Important Differences from Cisco:

1. **MikroTik uses "Traffic Flow" not "NetFlow"**
   - It's compatible with NetFlow v5/v9 but uses different terminology

2. **Interface Selection Required**
   - Must explicitly enable on interfaces
   - Use `interfaces=all` or specific interfaces

3. **Flow Timeouts**
   - Active: 30 minutes (how long to track active flow)
   - Inactive: 15 seconds (how long after last packet to export)

4. **Version Differences**
   - Version 5: Standard NetFlow
   - Version 9: More flexible, includes more fields

### Recommended Settings for ISP:

```routeros
/ip traffic-flow
set enabled=yes
set interfaces=all
set cache-entries=32k
set active-flow-timeout=1m
set inactive-flow-timeout=15s

/ip traffic-flow target
add address=10.64.131.92:2055 version=9
```

---

## Testing After Configuration

### 1. Generate Test Traffic
```routeros
# From MikroTik, ping something
/ping 8.8.8.8 count=50 size=1000

# Or browse websites if it's a gateway
```

### 2. Wait 15-60 seconds
(For inactive-flow-timeout to trigger export)

### 3. Check IPDR Server
```bash
# On IPDR server, check logs
tail -f /var/log/netflow_collector.log

# Should see:
# "NetFlow v5 packet from 10.64.X.X: N flows, seq XXX"
# "Stored IPDR record: ..."
```

### 4. Check Web Interface
- Login to IPDR system
- Go to **Live Monitoring**
- Enable **Auto-Refresh**
- Should see flows from MikroTik

---

## Firewall Considerations

### If MikroTik is Behind NAT:
```routeros
# Make sure outbound UDP is allowed
/ip firewall filter
add chain=output protocol=udp dst-address=10.64.131.92 dst-port=2055 action=accept
```

### If MikroTik Has Firewall:
```routeros
# Allow outbound to IPDR server
/ip firewall filter
add chain=output dst-address=10.64.131.92 protocol=udp dst-port=2055 action=accept
```

---

## Quick Setup Script (Copy & Paste)

```routeros
# Complete MikroTik NetFlow Setup for Sanghvi IPDR
/ip traffic-flow
set enabled=yes interfaces=all cache-entries=16k active-flow-timeout=1m inactive-flow-timeout=15s

/ip traffic-flow target
add address=10.64.131.92:2055 version=5

# Verify
/ip traffic-flow print
/ip traffic-flow target print

# Test connectivity
/ping 10.64.131.92 count=5
```

---

## Expected Timeline

After configuration:
- **Immediately:** MikroTik starts collecting flows
- **15 seconds - 1 minute:** First flows exported to server
- **15 seconds - 1 minute:** Flows appear in IPDR web interface

If not working after 2-3 minutes, troubleshoot network connectivity.

---

## Troubleshooting Checklist

- [ ] Traffic Flow enabled: `/ip traffic-flow print`
- [ ] Interfaces selected: Should not be empty
- [ ] Target configured: `/ip traffic-flow target print`
- [ ] Correct IP: 10.64.131.92
- [ ] Correct port: 2055
- [ ] Network connectivity: `/ping 10.64.131.92`
- [ ] Traffic on interfaces: `/interface print stats`
- [ ] Wait 1-2 minutes after config
- [ ] Check server logs: `tail -f /var/log/netflow_collector.log`

---

## Need Help?

### Check Server Status:
```bash
bash /app/scripts/verify_netflow.sh
```

### View Server Logs:
```bash
tail -f /var/log/netflow_collector.log
```

### Test Server is Receiving:
```bash
python3 /app/scripts/test_netflow_packet.py 10.64.131.92 2055
```

---

**Destination Address: 10.64.131.92:2055**
**NetFlow Version: 5 (recommended) or 9**
**Protocol: UDP**

Copy the Quick Setup Script above and paste it into your MikroTik terminal!
