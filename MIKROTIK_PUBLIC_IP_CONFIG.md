# MikroTik NetFlow Configuration - PUBLIC IP for Internet Access

## ⚠️ IMPORTANT - Use Public IP Address

**Your Server's Public IP Address: `104.198.214.223`**
**Port: `2055` (UDP)**
**NetFlow Version: `5` or `9`**

---

## ✅ CORRECT Configuration for MikroTik (Internet)

### Quick Setup - Copy & Paste:

```routeros
/ip traffic-flow
set enabled=yes interfaces=all cache-entries=16k active-flow-timeout=1m inactive-flow-timeout=15s

/ip traffic-flow target
add address=104.198.214.223:2055 version=5

/ip traffic-flow print
/ip traffic-flow target print
/ping 104.198.214.223 count=5
```

---

## Step-by-Step Configuration

### Via MikroTik Terminal/SSH:

1. **Enable Traffic Flow**
```routeros
/ip traffic-flow
set enabled=yes
set interfaces=all
```

2. **Add Target (Public IP)**
```routeros
/ip traffic-flow target
add address=104.198.214.223:2055 version=5
```

3. **Verify Configuration**
```routeros
/ip traffic-flow target print

# Should show:
# 0  address=104.198.214.223:2055 version=5
```

4. **Test Connectivity**
```routeros
/ping 104.198.214.223 count=10

# Should show successful replies
```

---

### Via WinBox/WebFig GUI:

1. **Go to: IP → Traffic Flow**
   - ✓ Enabled: **YES**
   - Interfaces: **all** (or select your WAN/LAN interfaces)
   - Cache Entries: **16384**
   - Active Flow Timeout: **00:01:00**
   - Inactive Flow Timeout: **00:00:15**

2. **Go to: IP → Traffic Flow → Targets**
   - Click **[+]** (Add New)
   - **Address:** `104.198.214.223`
   - **Port:** `2055`
   - **Version:** `5`
   - Click **OK**

3. **Verify in Targets List**
   - Should show: `104.198.214.223:2055 v5`

---

## Important Notes

### Why Public IP?

- **10.64.131.92** = Private IP (only works within the cloud network)
- **104.198.214.223** = Public IP (accessible from internet)
- Your MikroTik router on the internet **MUST** use the public IP

### Port Accessibility

- Port **2055 UDP** should be open on the cloud firewall
- NetFlow uses **UDP protocol** (not TCP)
- Make sure your ISP doesn't block outbound UDP traffic

---

## Testing & Verification

### 1. Test from MikroTik
```routeros
# Ping the public IP
/ping 104.198.214.223 count=10

# Should show replies with RTT times
```

### 2. Check Target Configuration
```routeros
/ip traffic-flow target print detail

# Verify shows:
# address=104.198.214.223
# port=2055
# version=5
```

### 3. Generate Some Traffic
```routeros
# Ping internet hosts to generate flows
/ping 8.8.8.8 count=50 size=1400

# Or
/ping 1.1.1.1 count=50 size=1400
```

### 4. Wait 1-2 Minutes
NetFlow will export flows after inactive timeout (15 seconds) or when cache fills up.

### 5. Check IPDR Server
**On Server:**
```bash
tail -f /var/log/netflow_collector.log
```

**Should see:**
```
NetFlow v5 packet from YOUR_MIKROTIK_IP: X flows, seq XXX
Stored IPDR record: ...
```

### 6. Check Web Interface
- Login to: https://sanghvi-dot-ipdr.preview.emergentagent.com
- Go to: **Live Monitoring**
- Enable: **Auto-Refresh**
- You should see flows appearing from your MikroTik

---

## Troubleshooting

### Issue: "Ping to 104.198.214.223 fails"

**Possible causes:**
1. Internet connectivity issue on MikroTik
2. ISP blocking ICMP (ping may be blocked but UDP might work)
3. Routing issue

**Solutions:**
```routeros
# Check internet connectivity
/ping 8.8.8.8

# Check default route
/ip route print

# If ping fails but you have internet, try sending NetFlow anyway
# (Some servers block ping but allow UDP)
```

---

### Issue: "Ping works but no NetFlow data"

**Check on MikroTik:**
```routeros
# Verify target is correct
/ip traffic-flow target print
# Must show: 104.198.214.223:2055

# Check if traffic flow is enabled
/ip traffic-flow print
# Must show: enabled: yes

# Check interfaces have traffic
/interface print stats
```

**Check on Server:**
```bash
# Monitor for incoming packets
tail -f /var/log/netflow_collector.log

# Should see packets arriving
```

---

### Issue: "Target shows but no packets sent"

**Possible causes:**
- No traffic on monitored interfaces
- Flow timeout too long
- Cache not filling up

**Solutions:**
```routeros
# Reduce timeouts for testing
/ip traffic-flow set active-flow-timeout=30s inactive-flow-timeout=10s

# Generate traffic
/ping 8.8.8.8 count=100 size=1400

# Wait 15-30 seconds
# Check target stats (if available in your RouterOS version)
```

---

### Issue: "Firewall blocking"

**On MikroTik:**
```routeros
# Allow outbound UDP to server
/ip firewall filter
add chain=output dst-address=104.198.214.223 protocol=udp dst-port=2055 action=accept place-before=0
```

---

## Complete Configuration Summary

```routeros
# ===================================
# MikroTik NetFlow Configuration
# Target: Sanghvi IPDR System
# ===================================

# Enable Traffic Flow
/ip traffic-flow
set enabled=yes
set interfaces=all
set cache-entries=16k
set active-flow-timeout=1m
set inactive-flow-timeout=15s

# Add Target Server (PUBLIC IP)
/ip traffic-flow target
add address=104.198.214.223:2055 version=5

# Verify Configuration
/ip traffic-flow print
/ip traffic-flow target print

# Test Connectivity
/ping 104.198.214.223 count=10

# Generate Test Traffic
/ping 8.8.8.8 count=50

# Check RouterOS Version (for reference)
/system resource print
```

---

## Expected Results

### After 1-2 minutes, you should see:

**On MikroTik:**
- Traffic Flow showing enabled
- Target configured with public IP
- Ping to 104.198.214.223 succeeding

**On IPDR Server:**
- Collector logs showing: `NetFlow v5 packet from YOUR_MIKROTIK_PUBLIC_IP`
- Records being stored: `Stored IPDR record: ...`

**On Web Interface:**
- Live Monitoring page showing flows
- Source IPs from your network
- Destination IPs (internet hosts)
- Protocol types, ports, data volumes

---

## Quick Reference

| Setting | Value |
|---------|-------|
| **Public IP** | 104.198.214.223 |
| **Port** | 2055 |
| **Protocol** | UDP |
| **NetFlow Version** | 5 or 9 |
| **Private IP (Don't Use)** | 10.64.131.92 |

---

## Firewall Requirements

### Cloud Provider (Server Side):
- Inbound UDP port 2055 must be open
- Source: Any (or restrict to your MikroTik's public IP if known)

### MikroTik (Router Side):
- Outbound UDP port 2055 must be allowed
- Destination: 104.198.214.223

---

## Alternative: Using Domain Name

If DNS is configured correctly, you can also use:
```routeros
/ip traffic-flow target
add address=sanghvi-dot-ipdr.preview.emergentagent.com:2055 version=5
```

But **IP address is recommended** for reliability (avoids DNS issues).

---

## Need Help?

### Verify Server is Ready:
```bash
bash /app/scripts/verify_netflow.sh
```

### Monitor Server Logs Live:
```bash
tail -f /var/log/netflow_collector.log
```

### Test Server is Working:
```bash
python3 /app/scripts/test_netflow_packet.py 104.198.214.223 2055
```

---

## Summary

✅ **USE THIS:** `104.198.214.223:2055`  
❌ **DON'T USE:** `10.64.131.92:2055` (private IP - won't work from internet)

Copy the configuration above and paste it into your MikroTik!

Flows should appear in the **Live Monitoring** page within 1-2 minutes after configuration.
