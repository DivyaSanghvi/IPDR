"""
NetFlow v5/v9 Collector for IPDR System
Captures network traffic data from routers and stores as IPDR records
"""

import asyncio
import socket
import struct
from datetime import datetime, timezone, timedelta
from motor.motor_asyncio import AsyncIOMotorClient
import os
from dotenv import load_dotenv
from pathlib import Path
import logging
import uuid

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# NetFlow v5 packet structure
NETFLOW_V5_HEADER_FORMAT = '!HHIIIIBBH'
NETFLOW_V5_HEADER_SIZE = 24
# NetFlow v5 record format: srcaddr, dstaddr, nexthop, input, output, dPkts, dOctets, First, Last, srcport, dstport, pad1, tcp_flags, prot, tos, src_as, dst_as, src_mask, dst_mask, pad2
NETFLOW_V5_RECORD_FORMAT = '!IIIHHIIIIHHBBBBHHBBxx'
NETFLOW_V5_RECORD_SIZE = 48

# Protocol mappings
PROTOCOL_MAP = {
    1: 'ICMP',
    6: 'TCP',
    17: 'UDP',
    47: 'GRE',
    50: 'ESP',
    51: 'AH',
    89: 'OSPF',
}

class NetFlowCollector:
    def __init__(self, host='0.0.0.0', port=2055):
        self.host = host
        self.port = port
        self.sock = None
        self.stats = {
            'packets_received': 0,
            'flows_processed': 0,
            'errors': 0
        }
    
    async def start(self):
        """Start the NetFlow collector UDP server"""
        loop = asyncio.get_event_loop()
        self.sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        self.sock.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        self.sock.bind((self.host, self.port))
        self.sock.setblocking(False)
        
        logger.info(f"NetFlow Collector started on {self.host}:{self.port}")
        logger.info("Waiting for NetFlow packets from routers...")
        
        while True:
            try:
                data, addr = await loop.sock_recvfrom(self.sock, 65535)
                self.stats['packets_received'] += 1
                await self.process_packet(data, addr)
            except Exception as e:
                logger.error(f"Error receiving packet: {e}")
                self.stats['errors'] += 1
    
    async def process_packet(self, data, addr):
        """Process NetFlow packet"""
        try:
            if len(data) < 2:
                return
            
            version = struct.unpack('!H', data[0:2])[0]
            
            if version == 5:
                await self.process_netflow_v5(data, addr)
            elif version == 9:
                logger.info(f"NetFlow v9 packet received from {addr} (parsing not fully implemented)")
            else:
                logger.warning(f"Unsupported NetFlow version {version} from {addr}")
        
        except Exception as e:
            logger.error(f"Error processing packet from {addr}: {e}")
            self.stats['errors'] += 1
    
    async def process_netflow_v5(self, data, addr):
        """Process NetFlow v5 packet"""
        try:
            # Parse header
            header = struct.unpack(NETFLOW_V5_HEADER_FORMAT, data[0:NETFLOW_V5_HEADER_SIZE])
            version, count, uptime, unix_secs, unix_nsecs, flow_seq, engine_type, engine_id, sampling = header
            
            logger.info(f"NetFlow v5 packet from {addr[0]}: {count} flows, seq {flow_seq}")
            
            # Parse flow records
            offset = NETFLOW_V5_HEADER_SIZE
            for i in range(count):
                if offset + NETFLOW_V5_RECORD_SIZE > len(data):
                    break
                
                record_data = data[offset:offset + NETFLOW_V5_RECORD_SIZE]
                flow = struct.unpack(NETFLOW_V5_RECORD_FORMAT, record_data)
                
                # Extract flow data (NetFlow v5 format)
                src_addr = socket.inet_ntoa(struct.pack('!I', flow[0]))
                dst_addr = socket.inet_ntoa(struct.pack('!I', flow[1]))
                next_hop = socket.inet_ntoa(struct.pack('!I', flow[2]))
                input_snmp = flow[3]
                output_snmp = flow[4]
                packets = flow[5]
                bytes_transferred = flow[6]
                first = flow[7]
                last = flow[8]
                src_port = flow[9]
                dst_port = flow[10]
                pad1 = flow[11]
                tcp_flags = flow[12]
                protocol = flow[13]
                tos = flow[14]
                src_as = flow[15]
                dst_as = flow[16]
                
                # Store as IPDR record
                await self.store_ipdr_record(
                    src_addr, dst_addr, src_port, dst_port,
                    protocol, bytes_transferred, packets,
                    first, last, uptime, addr[0]
                )
                
                self.stats['flows_processed'] += 1
                offset += NETFLOW_V5_RECORD_SIZE
        
        except Exception as e:
            logger.error(f"Error processing NetFlow v5 packet: {e}")
            self.stats['errors'] += 1
    
    async def store_ipdr_record(self, src_ip, dst_ip, src_port, dst_port,
                                 protocol, bytes_total, packets,
                                 first, last, uptime, router_ip):
        """Store flow as IPDR record in MongoDB"""
        try:
            protocol_name = PROTOCOL_MAP.get(protocol, f"PROTO_{protocol}")
            
            # Calculate actual session times
            current_time = datetime.now(timezone.utc)
            
            # Convert flow timestamps (milliseconds since router boot) to actual datetime
            # first and last are in milliseconds, uptime is current system uptime in milliseconds
            duration_ms = last - first if last > first else 0
            duration_sec = duration_ms / 1000
            
            # Session start time (approximately)
            session_start = current_time - timedelta(seconds=duration_sec)
            session_end = current_time if duration_sec > 0 else None
            
            # Generate session ID from flow data
            session_id = str(uuid.uuid4())
            
            # Create IPDR record with all fields
            ipdr_record = {
                'id': str(uuid.uuid4()),
                'subscriber_id': src_ip.replace('.', '_'),
                'subscriber_name': f"Subscriber_{src_ip.split('.')[-1]}",
                'session_id': session_id,
                'nas_identifier': router_ip,
                'source_ip': src_ip,
                'destination_ip': dst_ip,
                'source_port': src_port,
                'destination_port': dst_port,
                'translated_ip': None,  # NetFlow v5 doesn't provide this, v9 can
                'translated_port': None,  # NetFlow v5 doesn't provide this, v9 can
                'mac_address': None,
                'protocol': protocol_name,
                'session_start_time': session_start.isoformat(),
                'session_end_time': session_end.isoformat() if session_end else None,
                'duration_seconds': int(duration_sec),
                'bytes_uploaded': bytes_total // 2,  # Approximate split
                'bytes_downloaded': bytes_total // 2,
                'total_bytes': bytes_total,
                'authentication_status': 'SUCCESS',
                'location': f'Router_{router_ip}',
                'created_at': datetime.now(timezone.utc).isoformat()
            }
            
            await db.ipdr_records.insert_one(ipdr_record)
            logger.info(f"Stored IPDR record: {src_ip}:{src_port} -> {dst_ip}:{dst_port} "
                       f"({bytes_total} bytes, {duration_sec:.1f}s)")
        
        except Exception as e:
            logger.error(f"Error storing IPDR record: {e}")
    
    def get_stats(self):
        """Get collector statistics"""
        return self.stats

async def main():
    collector = NetFlowCollector(host='0.0.0.0', port=2055)
    
    # Print stats every 30 seconds
    async def print_stats():
        while True:
            await asyncio.sleep(30)
            stats = collector.get_stats()
            logger.info(f"Stats - Packets: {stats['packets_received']}, "
                       f"Flows: {stats['flows_processed']}, "
                       f"Errors: {stats['errors']}")
    
    # Run collector and stats printer concurrently
    await asyncio.gather(
        collector.start(),
        print_stats()
    )

if __name__ == '__main__':
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        logger.info("NetFlow collector stopped by user")
