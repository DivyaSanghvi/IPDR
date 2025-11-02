import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { API } from '@/App';
import { Button } from '@/components/ui/button';
import { Activity, RefreshCw, Radio } from 'lucide-react';
import { format } from 'date-fns';

const LiveMonitoring = () => {
  const [records, setRecords] = useState([]);
  const [isAutoRefresh, setIsAutoRefresh] = useState(true);
  const [loading, setLoading] = useState(false);
  const [collectorStatus, setCollectorStatus] = useState(null);

  useEffect(() => {
    fetchRecentRecords();
    fetchCollectorStatus();
    
    let interval;
    if (isAutoRefresh) {
      interval = setInterval(() => {
        fetchRecentRecords();
        fetchCollectorStatus();
      }, 5000); // Refresh every 5 seconds
    }
    
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isAutoRefresh]);

  const fetchRecentRecords = async () => {
    try {
      setLoading(true);
      const response = await axios.get(`${API}/ipdr/recent?limit=50`);
      setRecords(response.data.records);
    } catch (error) {
      console.error('Failed to fetch recent records:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchCollectorStatus = async () => {
    try {
      const response = await axios.get(`${API}/netflow/status`);
      setCollectorStatus(response.data);
    } catch (error) {
      console.error('Failed to fetch collector status:', error);
    }
  };

  const formatBytes = (bytes) => {
    if (!bytes) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${(bytes / Math.pow(k, i)).toFixed(2)} ${sizes[i]}`;
  };

  return (
    <div data-testid="live-monitoring-container">
      <div className="mb-8">
        <div className="flex justify-between items-center mb-6">
          <div>
            <h1 className="text-3xl font-bold text-slate-900 mb-2" data-testid="page-title">
              Live Network Monitoring
            </h1>
            <p className="text-slate-600" data-testid="page-subtitle">
              Real-time NetFlow data from routers
            </p>
          </div>
          <div className="flex space-x-3">
            <Button
              onClick={() => setIsAutoRefresh(!isAutoRefresh)}
              variant={isAutoRefresh ? "default" : "outline"}
              className={isAutoRefresh ? "bg-green-600 hover:bg-green-700" : ""}
              data-testid="auto-refresh-toggle"
            >
              <Radio className={`w-4 h-4 mr-2 ${isAutoRefresh ? 'animate-pulse' : ''}`} />
              {isAutoRefresh ? 'Auto-Refresh ON' : 'Auto-Refresh OFF'}
            </Button>
            <Button
              onClick={fetchRecentRecords}
              variant="outline"
              disabled={loading}
              data-testid="manual-refresh-button"
            >
              <RefreshCw className={`w-4 h-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
          </div>
        </div>

        {/* Connection Instructions */}
        <div className="bg-blue-50 border border-blue-200 rounded-xl p-6 mb-6" data-testid="connection-instructions">
          <div className="flex items-start justify-between mb-3">
            <h3 className="text-lg font-semibold text-blue-900 flex items-center">
              <Activity className="w-5 h-5 mr-2" />
              NetFlow Collector Status
            </h3>
            {collectorStatus && (
              <div className="flex items-center space-x-2">
                <div className={`w-3 h-3 rounded-full ${collectorStatus.status === 'active' ? 'bg-green-500 animate-pulse' : 'bg-red-500'}`}></div>
                <span className={`text-sm font-semibold ${collectorStatus.status === 'active' ? 'text-green-700' : 'text-red-700'}`}>
                  {collectorStatus.status === 'active' ? 'ACTIVE' : 'INACTIVE'}
                </span>
              </div>
            )}
          </div>
          
          {collectorStatus && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
              <div className="bg-white rounded-lg p-3 border border-blue-100">
                <div className="text-xs text-slate-600">Collector</div>
                <div className="text-sm font-semibold text-slate-900">
                  {collectorStatus.collector_running ? (
                    <span className="text-green-600">✓ Running</span>
                  ) : (
                    <span className="text-red-600">✗ Stopped</span>
                  )}
                </div>
                {collectorStatus.collector_pid && (
                  <div className="text-xs text-slate-500">PID: {collectorStatus.collector_pid}</div>
                )}
              </div>
              
              <div className="bg-white rounded-lg p-3 border border-blue-100">
                <div className="text-xs text-slate-600">Port Status</div>
                <div className="text-sm font-semibold text-slate-900">
                  {collectorStatus.port_listening ? (
                    <span className="text-green-600">✓ Listening</span>
                  ) : (
                    <span className="text-red-600">✗ Closed</span>
                  )}
                </div>
                <div className="text-xs text-slate-500">UDP {collectorStatus.port}</div>
              </div>
              
              <div className="bg-white rounded-lg p-3 border border-blue-100">
                <div className="text-xs text-slate-600">Last 5 Minutes</div>
                <div className="text-lg font-bold text-blue-600">
                  {collectorStatus.records_last_5min}
                </div>
                <div className="text-xs text-slate-500">flows received</div>
              </div>
              
              <div className="bg-white rounded-lg p-3 border border-blue-100">
                <div className="text-xs text-slate-600">Total Records</div>
                <div className="text-lg font-bold text-slate-900">
                  {collectorStatus.total_records.toLocaleString()}
                </div>
                <div className="text-xs text-slate-500">all time</div>
              </div>
            </div>
          )}
          
          <div className="space-y-2 text-sm text-blue-800">
            <p><strong>Server is listening on:</strong> Port 2055 (UDP)</p>
            <p><strong>Supported versions:</strong> NetFlow v5, v9</p>
            <p className="mt-4"><strong>Router Configuration Example (Cisco):</strong></p>
            <div className="bg-white rounded p-3 font-mono text-xs mt-2 border border-blue-200">
              <div>interface GigabitEthernet0/0</div>
              <div className="ml-4">ip flow ingress</div>
              <div className="ml-4">ip flow egress</div>
              <div>!</div>
              <div>ip flow-export version 5</div>
              <div>ip flow-export destination {window.location.hostname} 2055</div>
              <div>ip flow-export source GigabitEthernet0/0</div>
            </div>
            <p className="mt-3 text-xs text-slate-600">
              Note: Replace interface names with your actual router interfaces.
            </p>
            {collectorStatus && !collectorStatus.collector_running && (
              <div className="mt-4 p-3 bg-amber-50 border border-amber-200 rounded">
                <p className="text-amber-800 font-semibold">⚠️ Collector is not running!</p>
                <p className="text-amber-700 text-xs mt-1">
                  Start it with: <code className="bg-amber-100 px-2 py-1 rounded">cd /app/backend && python netflow_collector.py</code>
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Live Records Stream */}
      <div className="bg-white rounded-xl shadow-md border border-slate-200" data-testid="live-records-container">
        <div className="border-b border-slate-200 px-6 py-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-slate-900" data-testid="records-heading">
              Recent Traffic Flows
            </h2>
            <div className="flex items-center space-x-2">
              <div className={`w-2 h-2 rounded-full ${isAutoRefresh ? 'bg-green-500 animate-pulse' : 'bg-gray-400'}`}></div>
              <span className="text-sm text-slate-600">{records.length} records</span>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto" style={{maxHeight: '600px', overflowY: 'auto'}}>
          {records.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-64 text-center p-6" data-testid="no-records">
              <Activity className="w-16 h-16 text-slate-300 mb-4" />
              <p className="text-slate-600 text-lg mb-2">No traffic data yet</p>
              <p className="text-slate-500 text-sm">
                Configure your router to send NetFlow data to this server on port 2055
              </p>
            </div>
          ) : (
            <table className="data-table" data-testid="live-records-table">
              <thead className="sticky top-0 bg-slate-100">
                <tr>
                  <th>Timestamp</th>
                  <th>Source</th>
                  <th>Destination</th>
                  <th>Translated (NAT)</th>
                  <th>Protocol</th>
                  <th>Bytes</th>
                  <th>Duration</th>
                  <th>Router</th>
                </tr>
              </thead>
              <tbody>
                {records.map((record, index) => (
                  <tr 
                    key={record.id} 
                    className={index === 0 ? 'bg-green-50' : ''}
                    data-testid={`live-record-${index}`}
                  >
                    <td className="text-sm">
                      {format(new Date(record.created_at), 'HH:mm:ss')}
                    </td>
                    <td className="font-mono text-sm">
                      {record.source_ip}:{record.source_port || '-'}
                    </td>
                    <td className="font-mono text-sm">
                      {record.destination_ip || 'N/A'}:{record.destination_port || '-'}
                    </td>
                    <td className="font-mono text-xs">
                      {record.translated_ip ? (
                        `${record.translated_ip}:${record.translated_port || '-'}`
                      ) : (
                        <span className="text-slate-400">-</span>
                      )}
                    </td>
                    <td>
                      <span className="badge badge-info text-xs">{record.protocol}</span>
                    </td>
                    <td className="text-sm">
                      {formatBytes(record.total_bytes)}
                    </td>
                    <td className="text-sm">
                      {record.duration_seconds ? `${record.duration_seconds}s` : '-'}
                    </td>
                    <td className="text-sm text-slate-600">
                      {record.location || record.nas_identifier}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Start NetFlow Collector Instructions */}
      <div className="mt-6 bg-amber-50 border border-amber-200 rounded-xl p-6" data-testid="collector-instructions">
        <h3 className="text-lg font-semibold text-amber-900 mb-3">
          Starting NetFlow Collector Service
        </h3>
        <div className="space-y-2 text-sm text-amber-800">
          <p>To start collecting NetFlow data from your routers, run the collector service:</p>
          <div className="bg-white rounded p-3 font-mono text-xs mt-2 border border-amber-200">
            <div>cd /app/backend</div>
            <div>python netflow_collector.py</div>
          </div>
          <p className="mt-2">
            The collector will listen on UDP port 2055 and automatically store incoming flows as IPDR records.
          </p>
        </div>
      </div>
    </div>
  );
};

export default LiveMonitoring;
