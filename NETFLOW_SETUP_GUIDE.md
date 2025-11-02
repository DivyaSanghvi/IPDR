# NetFlow Integration Guide for Sanghvi IPDR System

## Overview
The Sanghvi IPDR System can capture real-time network traffic data from your routers using NetFlow protocol. This guide explains how to configure your router to send NetFlow data to the IPDR system.

## Server Configuration

**NetFlow Collector Details:**
- Protocol: UDP
- Port: 2055
- Supported Versions: NetFlow v5, v9
- Server IP: Your IPDR system server IP address

## Starting the NetFlow Collector

On your IPDR server, run:

```bash
cd /app/backend
python netflow_collector.py
```

The collector will:
- Listen on UDP port 2055
- Parse incoming NetFlow packets
- Automatically create IPDR records in the database
- Log statistics every 30 seconds

## Router Configuration

### Cisco IOS/IOS-XE Routers

#### Basic NetFlow v5 Configuration

```cisco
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
ip flow-export destination <IPDR_SERVER_IP> 2055
ip flow-export source GigabitEthernet0/0

! Optional: Configure flow cache settings
ip flow-cache timeout active 1
ip flow-cache timeout inactive 15
```

#### NetFlow v9 Configuration (Flexible)

```cisco
! Create flow record
flow record IPDR-RECORD
 match ipv4 source address
 match ipv4 destination address
 match ipv4 protocol
 match transport source-port
 match transport destination-port
 collect counter bytes
 collect counter packets
 collect timestamp absolute first
 collect timestamp absolute last
!

! Create flow exporter
flow exporter IPDR-EXPORTER
 destination <IPDR_SERVER_IP>
 transport udp 2055
 source GigabitEthernet0/0
 version 9
!

! Create flow monitor
flow monitor IPDR-MONITOR
 record IPDR-RECORD
 exporter IPDR-EXPORTER
 cache timeout active 60
 cache timeout inactive 15
!

! Apply to interfaces
interface GigabitEthernet0/0
 ip flow monitor IPDR-MONITOR input
 ip flow monitor IPDR-MONITOR output
!
interface GigabitEthernet0/1
 ip flow monitor IPDR-MONITOR input
 ip flow monitor IPDR-MONITOR output
```

### Verification Commands

```cisco
! Check NetFlow configuration
show ip flow export
show ip cache flow

! For NetFlow v9/IPFIX
show flow monitor IPDR-MONITOR cache
show flow exporter IPDR-EXPORTER statistics
```

## MikroTik RouterOS Configuration

```routeros
/ip traffic-flow
set enabled=yes
set interfaces=ether1,ether2
set active-flow-timeout=30m
set inactive-flow-timeout=15s

/ip traffic-flow target
add dst-address=<IPDR_SERVER_IP> port=2055 version=5
```

## Juniper JunOS Configuration

```junos
set forwarding-options sampling instance netflow-instance input rate 1
set forwarding-options sampling instance netflow-instance family inet output flow-server <IPDR_SERVER_IP> port 2055
set forwarding-options sampling instance netflow-instance family inet output flow-server <IPDR_SERVER_IP> version 5
set forwarding-options sampling instance netflow-instance family inet output interface ge-0/0/0

set interfaces ge-0/0/0 unit 0 family inet sampling input
set interfaces ge-0/0/1 unit 0 family inet sampling input
```

## Troubleshooting

### 1. No Data Appearing in IPDR System

**Check collector is running:**
```bash
ps aux | grep netflow_collector
```

**Check port is listening:**
```bash
netstat -ulnp | grep 2055
```

**Check firewall rules:**
```bash
# Allow UDP port 2055
sudo ufw allow 2055/udp
# or
sudo iptables -A INPUT -p udp --dport 2055 -j ACCEPT
```

### 2. Router Not Sending Data

**Verify NetFlow configuration on router:**
```cisco
show ip flow export
show ip cache flow
```

**Check network connectivity:**
```bash
# From router
ping <IPDR_SERVER_IP>

# Check if packets are reaching server
sudo tcpdump -i any udp port 2055 -n
```

### 3. Packet Loss or Delayed Data

**Increase flow cache timeout on router:**
```cisco
ip flow-cache timeout active 1
ip flow-cache timeout inactive 15
```

**Check collector logs:**
```bash
tail -f /var/log/netflow_collector.log
```

## Monitoring NetFlow Data

### In the IPDR Web Interface

1. Login to Sanghvi IPDR System
2. Navigate to **Live Monitoring** page
3. Enable **Auto-Refresh** for real-time updates
4. View incoming traffic flows with:
   - Source and destination IP:Port
   - Protocol type
   - Bytes transferred
   - Timestamp
   - Router identifier

### NetFlow Data Fields Captured

The system captures and stores:
- Source IP address and port
- Destination IP address and port
- Protocol (TCP, UDP, ICMP, etc.)
- Bytes transferred (upload/download)
- Packet count
- Session start/end times
- Duration
- Router/NAS identifier
- Interface information

## Performance Considerations

### High-Traffic Networks

For networks with high traffic volume:

1. **Sampling:** Enable sampling on router to reduce NetFlow data volume
   ```cisco
   ip flow-export version 5 peer-as
   ip flow-cache entries 65536
   ```

2. **Multiple Collectors:** Distribute load across multiple IPDR servers

3. **Database Optimization:** Ensure MongoDB has adequate resources and indexing

### Expected Performance

- **Small network (< 100 Mbps):** ~1,000-5,000 flows/minute
- **Medium network (100-1000 Mbps):** ~10,000-50,000 flows/minute
- **Large network (> 1 Gbps):** Consider sampling (1:100 or 1:1000)

## Security Best Practices

1. **Restrict NetFlow traffic:**
   ```bash
   # Only allow NetFlow from specific router IPs
   sudo iptables -A INPUT -p udp --dport 2055 -s <ROUTER_IP> -j ACCEPT
   sudo iptables -A INPUT -p udp --dport 2055 -j DROP
   ```

2. **Use dedicated management network** for NetFlow export

3. **Monitor collector performance** and disk space usage

4. **Implement data retention policy** according to TRAI/DOT guidelines (minimum 1 year)

## Compliance Notes

### TRAI/DOT Requirements

The NetFlow integration helps meet these requirements:
- ✅ Real-time traffic monitoring
- ✅ Source/destination IP logging
- ✅ Port information capture
- ✅ Protocol identification
- ✅ Timestamp accuracy
- ✅ Data volume tracking
- ✅ 1-year data retention capability

### Data Storage

NetFlow records are automatically converted to IPDR format and stored with:
- Subscriber identification (based on source IP)
- Session details
- Traffic statistics
- Authentication status
- Router/location information

## Support

For issues or questions:
1. Check collector logs: `/var/log/netflow_collector.log`
2. Verify router configuration
3. Test network connectivity
4. Review firewall rules
5. Check MongoDB storage capacity

## Example: Complete Setup for Class A ISP

```bash
# 1. On IPDR Server
cd /app/backend
python netflow_collector.py &

# 2. Verify collector is running
ps aux | grep netflow
netstat -ulnp | grep 2055

# 3. Configure firewall
sudo ufw allow 2055/udp

# 4. On Router (Cisco)
configure terminal
interface range GigabitEthernet0/0 - 1
 ip flow ingress
 ip flow egress
!
ip flow-export version 5
ip flow-export destination <IPDR_SERVER_IP> 2055
ip flow-export source Loopback0
ip flow-cache timeout active 1
ip flow-cache timeout inactive 15
end
write memory

# 5. Verify on Router
show ip flow export
show ip cache flow

# 6. Monitor on IPDR System
# Access web interface -> Live Monitoring
# Enable Auto-Refresh
# View real-time traffic flows
```

---

**Document Version:** 1.0  
**Last Updated:** November 2025  
**System:** Sanghvi IPDR Management System
