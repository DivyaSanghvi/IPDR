# IPDR System - Complete Feature Summary

## Enhanced IPDR Records with NetFlow Integration

### All Fields Captured in IPDR Records

#### Network Identification
- **Subscriber ID**: Unique identifier for the subscriber
- **Subscriber Name**: Display name for the subscriber
- **Session ID**: Unique session identifier (UUID)
- **NAS Identifier**: Network Access Server/Router identifier

#### Network Addressing
- **Source IP**: Origin IP address
- **Source Port**: Origin port number
- **Destination IP**: Target IP address
- **Destination Port**: Target port number
- **Translated IP (NAT)**: Post-NAT translation IP address
- **Translated Port (NAT)**: Post-NAT translation port number
- **MAC Address**: Hardware address (when available)

#### Protocol & Authentication
- **Protocol**: TCP, UDP, HTTP, HTTPS, FTP, ICMP, etc.
- **Authentication Status**: SUCCESS, FAILED, PENDING

#### Session Timing
- **Session Start Time**: When the session began (ISO 8601 format)
- **Session End Time**: When the session ended (ISO 8601 format)
- **Duration**: Session length in seconds
- **Created At**: When the record was created in the system

#### Data Transfer
- **Bytes Uploaded**: Amount of data sent from source
- **Bytes Downloaded**: Amount of data received by source
- **Total Bytes**: Combined upload + download

#### Location & Router
- **Location**: Physical or logical location identifier
- **NAS/Router Identifier**: Which router/device captured the traffic

## NetFlow Collector Features

### Automatic IPDR Record Creation

When you start the NetFlow collector:
```bash
cd /app/backend
python netflow_collector.py
```

The collector will:
1. Listen on UDP port 2055
2. Parse incoming NetFlow v5/v9 packets
3. Extract all flow information
4. Calculate session start/end times from flow timestamps
5. Automatically create IPDR records in MongoDB
6. Display in Live Monitoring page in real-time

### What Gets Captured from NetFlow

From each NetFlow packet, the system captures:
- Source and destination IP addresses
- Source and destination ports
- Protocol type (automatically mapped to readable names)
- Bytes transferred in the flow
- Packet count
- Flow start and end times (converted to actual timestamps)
- Router IP (as NAS identifier)
- Duration calculated from flow timings

### IPDR Records Table Display

The IPDR Records page now shows:

| Column | Description |
|--------|-------------|
| Subscriber | Subscriber name and ID |
| Source IP:Port | Origin address with port |
| Dest IP:Port | Destination address with port |
| Translated (NAT) | NAT-translated IP and port (if available) |
| Protocol | Protocol badge (TCP, UDP, HTTP, etc.) |
| Data (Up/Down) | Upload ↑ and Download ↓ in human-readable format |
| Start Time | Session start timestamp |
| End Time | Session end timestamp (or dash if active) |
| Duration | Session length in seconds |
| Actions | View detailed record |

### Live Monitoring Display

The Live Monitoring page shows real-time flows with:

| Column | Description |
|--------|-------------|
| Timestamp | When the flow was captured |
| Source | Source IP:Port |
| Destination | Destination IP:Port |
| Translated (NAT) | NAT-translated address |
| Protocol | Protocol type |
| Bytes | Total data transferred |
| Duration | Flow duration |
| Router | Router/NAS that sent the flow |

### Detailed Record View

Click the eye icon on any record to see complete details organized by:

**Network Details:**
- Source IP:Port
- Destination IP:Port
- Translated IP and Port (NAT)
- Protocol
- MAC Address

**Session Timing:**
- Start Time (full timestamp)
- End Time (full timestamp or "Active")
- Duration (in seconds)

**Data Transfer:**
- Bytes Uploaded (with size units)
- Bytes Downloaded (with size units)
- Total Bytes

**Router & Location:**
- NAS Identifier
- Location
- Authentication Status

## Manual IPDR Record Entry

When adding records manually through the UI, you can now enter:

- All network addressing fields (source, destination, translated)
- Source and destination ports
- Translated IP and port for NAT scenarios
- All standard IPDR fields

## NetFlow Testing

### Test Without Router

Use the test scripts provided in `/app/TESTING_NETFLOW.md`:

```python
# Send test NetFlow v5 packet
python /tmp/test_netflow.py
```

The test record will appear:
1. In the NetFlow collector logs
2. In MongoDB as an IPDR record
3. On the Live Monitoring page
4. In the IPDR Records table

### Test With Real Router

Configure your router to export NetFlow:

**Cisco Example:**
```cisco
interface GigabitEthernet0/0
 ip flow ingress
 ip flow egress

ip flow-export version 5
ip flow-export destination <IPDR_SERVER_IP> 2055
ip flow-export source GigabitEthernet0/0
```

All traffic through the router will be captured and stored as IPDR records automatically.

## Compliance & TRAI/DOT Requirements

The system now captures ALL fields required by TRAI/DOT guidelines:

✅ Subscriber identification
✅ Source and destination IP addresses
✅ Source and destination ports
✅ NAT translation information
✅ Protocol identification
✅ Session start and end times
✅ Session duration
✅ Data volume (upload/download/total)
✅ Router/NAS identification
✅ Location tracking
✅ Timestamp accuracy
✅ 1-year data retention capability

## Database Schema

Each IPDR record in MongoDB contains:

```json
{
  "id": "uuid",
  "subscriber_id": "string",
  "subscriber_name": "string",
  "session_id": "uuid",
  "nas_identifier": "string",
  "source_ip": "string",
  "destination_ip": "string",
  "source_port": "integer",
  "destination_port": "integer",
  "translated_ip": "string or null",
  "translated_port": "integer or null",
  "mac_address": "string or null",
  "protocol": "enum (TCP, UDP, HTTP, HTTPS, FTP, ICMP, OTHER)",
  "session_start_time": "ISO 8601 datetime",
  "session_end_time": "ISO 8601 datetime or null",
  "duration_seconds": "integer",
  "bytes_uploaded": "integer",
  "bytes_downloaded": "integer",
  "total_bytes": "integer",
  "authentication_status": "string",
  "location": "string or null",
  "created_at": "ISO 8601 datetime"
}
```

## API Endpoints

### Get Recent Records (for Live Monitoring)
```
GET /api/ipdr/recent?limit=50
Authorization: Bearer <token>
```

Returns the most recent 50 IPDR records sorted by creation time.

### Search IPDR Records
```
POST /api/ipdr/search
Authorization: Bearer <token>
Content-Type: application/json

{
  "subscriber_id": "optional",
  "source_ip": "optional",
  "protocol": "optional",
  "start_date": "optional ISO datetime",
  "end_date": "optional ISO datetime",
  "page": 1,
  "page_size": 20
}
```

Returns paginated, filtered IPDR records.

### Export Records
```
GET /api/ipdr/export?start_date=YYYY-MM-DD&end_date=YYYY-MM-DD
Authorization: Bearer <token>
```

Returns all matching records for CSV export.

## Performance & Scalability

### Expected Capacity

- **Small ISP (< 1,000 subscribers)**: 10,000-50,000 flows/day
- **Medium ISP (1,000-10,000 subscribers)**: 100,000-500,000 flows/day
- **Large ISP (> 10,000 subscribers)**: Consider NetFlow sampling

### Optimization Tips

1. **Enable sampling on high-traffic routers**: 1:100 or 1:1000 sampling ratio
2. **Index MongoDB fields**: 
   ```javascript
   db.ipdr_records.createIndex({ "created_at": -1 })
   db.ipdr_records.createIndex({ "source_ip": 1 })
   db.ipdr_records.createIndex({ "session_start_time": -1 })
   ```
3. **Set up data archival**: Move old records (> 1 year) to cold storage
4. **Monitor disk space**: NetFlow can generate large volumes of data

## Security Considerations

1. **Firewall**: Restrict UDP port 2055 to known router IPs only
2. **Access Control**: Use JWT authentication for all API access
3. **Role-Based Permissions**: Admin/Operator/Auditor roles enforced
4. **Data Encryption**: Enable MongoDB encryption at rest
5. **Network Isolation**: Use dedicated management network for NetFlow

## Quick Reference

### Start NetFlow Collector
```bash
cd /app/backend
python netflow_collector.py
```

### Check Collector Status
```bash
ps aux | grep netflow_collector
netstat -ulnp | grep 2055
```

### View Live Data
1. Login to IPDR System
2. Navigate to "Live Monitoring"
3. Enable "Auto-Refresh"
4. See flows in real-time

### View All Records
1. Navigate to "IPDR Records"
2. Use filters to search
3. Click eye icon for full details
4. Export to CSV if needed

### Configure Router
See `/app/NETFLOW_SETUP_GUIDE.md` for detailed router configurations for:
- Cisco IOS/IOS-XE
- MikroTik RouterOS
- Juniper JunOS

---

**System Version**: 2.0  
**Last Updated**: November 2025  
**Compliance**: TRAI & DOT Guidelines for Class A ISP
