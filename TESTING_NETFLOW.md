# Quick Start: Testing NetFlow Integration

## Start NetFlow Collector

Run the NetFlow collector service on your IPDR server:

```bash
cd /app/backend
python netflow_collector.py
```

You should see:
```
NetFlow Collector started on 0.0.0.0:2055
Waiting for NetFlow packets from routers...
```

## Testing Without a Real Router

If you don't have a physical router available, you can test with a NetFlow simulator or generate test packets:

### Option 1: Use nfgen (NetFlow Generator)

```bash
# Install nfgen
pip install nfgen

# Generate test NetFlow v5 packets
nfgen -V 5 -n 10 -t <IPDR_SERVER_IP> -p 2055
```

### Option 2: Use softflowd (Software Flow Exporter)

```bash
# Install softflowd
sudo apt-get install softflowd

# Start monitoring an interface and export flows
sudo softflowd -i eth0 -n <IPDR_SERVER_IP>:2055 -v 5
```

### Option 3: Manual Test with Python Script

Create a file `/tmp/test_netflow.py`:

```python
import socket
import struct
import time

# NetFlow v5 packet structure (simplified)
def create_netflow_v5_packet(src_ip, dst_ip, src_port, dst_port, protocol, bytes_count):
    # Header
    version = 5
    count = 1  # Number of flow records
    uptime = int(time.time() * 1000)
    unix_secs = int(time.time())
    unix_nsecs = 0
    flow_seq = 1
    engine_type = 0
    engine_id = 0
    sampling = 0
    
    header = struct.pack('!HHIIIIBBH', version, count, uptime, unix_secs, 
                        unix_nsecs, flow_seq, engine_type, engine_id, sampling)
    
    # Flow record
    src_addr = struct.unpack('!I', socket.inet_aton(src_ip))[0]
    dst_addr = struct.unpack('!I', socket.inet_aton(dst_ip))[0]
    next_hop = 0
    input_snmp = 0
    output_snmp = 0
    packets = 10
    first = uptime - 5000
    last = uptime
    tcp_flags = 0
    tos = 0
    src_as = 0
    dst_as = 0
    
    flow = struct.pack('!IIIIHH2xBBBxHHIIHHxxxxxx',
                      src_addr, dst_addr, next_hop, input_snmp, output_snmp,
                      packets, bytes_count, first, last, src_port, dst_port,
                      tcp_flags, protocol, tos, src_as, dst_as)
    
    return header + flow

# Send test NetFlow packet
sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)

# Test data
test_flows = [
    ('192.168.1.100', '8.8.8.8', 54321, 443, 6, 5000),  # TCP to Google DNS
    ('192.168.1.101', '1.1.1.1', 12345, 80, 6, 10000),  # TCP to Cloudflare
    ('192.168.1.102', '8.8.4.4', 53212, 53, 17, 512),   # UDP DNS query
]

server_ip = 'localhost'  # Change to your IPDR server IP
server_port = 2055

print(f"Sending test NetFlow packets to {server_ip}:{server_port}")

for src_ip, dst_ip, src_port, dst_port, protocol, bytes_count in test_flows:
    packet = create_netflow_v5_packet(src_ip, dst_ip, src_port, dst_port, 
                                     protocol, bytes_count)
    sock.sendto(packet, (server_ip, server_port))
    print(f"Sent flow: {src_ip}:{src_port} -> {dst_ip}:{dst_port}")
    time.sleep(1)

print("Test packets sent!")
sock.close()
```

Run the test:
```bash
python /tmp/test_netflow.py
```

## Verify NetFlow Data is Being Received

### Method 1: Check Collector Logs

The collector will log received packets:
```
NetFlow v5 packet from ('127.0.0.1', 54321): 1 flows, seq 1
Stored IPDR record: 192.168.1.100:54321 -> 8.8.8.8:443 (5000 bytes)
```

### Method 2: Check Database

```bash
# Connect to MongoDB
mongosh mongodb://localhost:27017/sanghvi_ipdr

# Count records
db.ipdr_records.count()

# View recent records
db.ipdr_records.find().sort({created_at: -1}).limit(5).pretty()
```

### Method 3: Check Web Interface

1. Login to IPDR System
2. Go to **Live Monitoring** page
3. Enable **Auto-Refresh**
4. You should see the test flows appear in the table

### Method 4: Check Network Traffic

```bash
# Monitor incoming UDP packets on port 2055
sudo tcpdump -i any udp port 2055 -n -v

# You should see:
# IP router-ip > server-ip: UDP, length 72
```

## Simulating Continuous Traffic

For continuous testing, use this script:

```python
import socket
import struct
import time
import random

def send_continuous_flows(server_ip, duration_minutes=5):
    sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    
    start_time = time.time()
    flow_count = 0
    
    while (time.time() - start_time) < duration_minutes * 60:
        # Generate random flow
        src_ip = f"192.168.1.{random.randint(100, 200)}"
        dst_ip = f"{random.randint(1, 255)}.{random.randint(1, 255)}.{random.randint(1, 255)}.{random.randint(1, 255)}"
        src_port = random.randint(1024, 65535)
        dst_port = random.choice([80, 443, 53, 22, 3389, 8080])
        protocol = random.choice([6, 17])  # TCP or UDP
        bytes_count = random.randint(100, 100000)
        
        packet = create_netflow_v5_packet(src_ip, dst_ip, src_port, 
                                         dst_port, protocol, bytes_count)
        sock.sendto(packet, (server_ip, 2055))
        
        flow_count += 1
        if flow_count % 10 == 0:
            print(f"Sent {flow_count} flows...")
        
        time.sleep(2)  # Send a flow every 2 seconds
    
    print(f"Completed! Sent {flow_count} total flows")
    sock.close()

# Run for 5 minutes
send_continuous_flows('localhost', duration_minutes=5)
```

## Real Router Testing Checklist

When ready to test with a real router:

- [ ] NetFlow collector is running on IPDR server
- [ ] Firewall allows UDP port 2055
- [ ] Router can ping IPDR server
- [ ] NetFlow is configured on router interfaces
- [ ] NetFlow export destination is set correctly
- [ ] Verify with `show ip flow export` on router
- [ ] Check for flows with `show ip cache flow`
- [ ] Monitor Live Monitoring page for incoming data
- [ ] Verify IPDR records are being created in database

## Troubleshooting

**No packets received:**
```bash
# Check if collector is running
ps aux | grep netflow_collector

# Check if port is open
sudo netstat -ulnp | grep 2055

# Check firewall
sudo ufw status
sudo ufw allow 2055/udp
```

**Packets received but not stored:**
```bash
# Check collector logs for errors
# Check MongoDB connection
mongosh mongodb://localhost:27017/sanghvi_ipdr
db.runCommand({ping: 1})
```

**Router not sending flows:**
```bash
# On router
show ip flow export
show ip cache flow

# Clear flow cache to force export
clear ip flow stats
```

## Performance Testing

To test system capacity:

```bash
# Generate high volume (be careful!)
for i in {1..1000}; do python /tmp/test_netflow.py & done

# Monitor system resources
htop
df -h  # Check disk space
mongosh --eval "db.ipdr_records.stats()"  # Check DB size
```

## Expected Results

After sending test flows, you should see:
1. ✅ Collector logs showing received packets
2. ✅ New records in MongoDB database
3. ✅ Live Monitoring page shows flows with auto-refresh
4. ✅ IPDR Records page shows all captured data with ports
5. ✅ Dashboard stats update with new records

---

Happy Testing! 🚀
