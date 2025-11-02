#!/usr/bin/env python3
"""
Test NetFlow Collector - Send Sample NetFlow v5 Packet
This script sends a test NetFlow packet to verify the collector is working
"""

import socket
import struct
import time

def create_netflow_v5_test_packet():
    """Create a simple NetFlow v5 packet for testing"""
    
    # Header (24 bytes)
    version = 5
    count = 1  # 1 flow record
    uptime = int(time.time() * 1000) % (2**32)  # System uptime in milliseconds
    unix_secs = int(time.time())
    unix_nsecs = 0
    flow_seq = 1
    engine_type = 0
    engine_id = 0
    sampling = 0
    
    header = struct.pack('!HHIIIIBBH', 
                        version, count, uptime, unix_secs, unix_nsecs,
                        flow_seq, engine_type, engine_id, sampling)
    
    # Flow record (48 bytes)
    src_ip = struct.unpack('!I', socket.inet_aton('192.168.1.100'))[0]
    dst_ip = struct.unpack('!I', socket.inet_aton('8.8.8.8'))[0]
    next_hop = 0
    input_snmp = 0
    output_snmp = 0
    packets = 10
    bytes_count = 5000
    first = uptime - 5000
    last = uptime
    src_port = 54321
    dst_port = 443
    tcp_flags = 0x02  # SYN
    protocol = 6  # TCP
    tos = 0
    src_as = 0
    dst_as = 0
    
    # NetFlow v5 record format: 48 bytes
    # srcaddr, dstaddr, nexthop (4 bytes each = 12 bytes)
    # input, output (2 bytes each = 4 bytes)
    # dPkts, dOctets (4 bytes each = 8 bytes)
    # First, Last (4 bytes each = 8 bytes)
    # srcport, dstport (2 bytes each = 4 bytes)
    # pad1 (1 byte), tcp_flags (1 byte), prot (1 byte), tos (1 byte) = 4 bytes
    # src_as, dst_as (2 bytes each = 4 bytes)
    # src_mask, dst_mask (1 byte each = 2 bytes)
    # pad2 (2 bytes)
    # Total = 48 bytes
    flow = struct.pack('!IIIHHIIIIHHBBBBHHBBxx',
                      src_ip, dst_ip, next_hop,
                      input_snmp, output_snmp,
                      packets, bytes_count,
                      first, last,
                      src_port, dst_port,
                      0,  # pad1
                      tcp_flags, protocol, tos,
                      src_as, dst_as,
                      0, 0)  # src_mask, dst_mask
    
    return header + flow

def test_netflow_collector(host='localhost', port=2055):
    """Send test NetFlow packet to collector"""
    
    print("=" * 60)
    print("NetFlow Collector Test")
    print("=" * 60)
    print(f"\nTarget: {host}:{port}")
    print("\nGenerating test NetFlow v5 packet...")
    
    packet = create_netflow_v5_test_packet()
    
    print(f"Packet size: {len(packet)} bytes")
    print(f"Version: 5")
    print(f"Flows: 1")
    print(f"Test flow: 192.168.1.100:54321 -> 8.8.8.8:443 (TCP, 5000 bytes)")
    print("\nSending test packet...")
    
    try:
        sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        sock.sendto(packet, (host, port))
        print("✅ Test packet sent successfully!")
        print("\nCheck the following:")
        print("1. Collector logs: tail -f /var/log/netflow_collector.log")
        print("2. Should see: 'NetFlow v5 packet from...'")
        print("3. Should see: 'Stored IPDR record: 192.168.1.100:54321 -> 8.8.8.8:443'")
        print("4. Web interface: Live Monitoring page should show the test flow")
        print("\nWait a few seconds then check MongoDB:")
        print("mongosh mongodb://localhost:27017/sanghvi_ipdr --eval \"db.ipdr_records.find().sort({created_at:-1}).limit(1).pretty()\"")
        
    except Exception as e:
        print(f"❌ Error sending packet: {e}")
        return False
    finally:
        sock.close()
    
    print("\n" + "=" * 60)
    return True

if __name__ == '__main__':
    import sys
    
    host = sys.argv[1] if len(sys.argv) > 1 else 'localhost'
    port = int(sys.argv[2]) if len(sys.argv) > 2 else 2055
    
    test_netflow_collector(host, port)
