import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { API } from '@/App';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { toast } from 'sonner';
import { Search, ChevronLeft, ChevronRight, Download, Plus, Eye, Database } from 'lucide-react';
import { format } from 'date-fns';

const IPDRRecords = () => {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchParams, setSearchParams] = useState({
    subscriber_id: '',
    source_ip: '',
    protocol: '',
    start_date: '',
    end_date: '',
    page: 1,
    page_size: 20
  });
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    page_size: 20,
    total_pages: 0
  });
  const [selectedRecord, setSelectedRecord] = useState(null);
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [newRecord, setNewRecord] = useState({
    subscriber_id: '',
    subscriber_name: '',
    session_id: '',
    nas_identifier: '',
    source_ip: '',
    destination_ip: '',
    source_port: '',
    destination_port: '',
    translated_ip: '',
    translated_port: '',
    mac_address: '',
    protocol: 'HTTP',
    bytes_uploaded: 0,
    bytes_downloaded: 0,
    location: '',
    authentication_status: 'SUCCESS'
  });

  useEffect(() => {
    fetchRecords();
  }, [searchParams.page]);

  const fetchRecords = async () => {
    setLoading(true);
    try {
      // Filter out empty strings from searchParams
      const cleanedParams = {
        ...searchParams,
        start_date: searchParams.start_date || null,
        end_date: searchParams.end_date || null,
        protocol: searchParams.protocol === 'all' ? '' : searchParams.protocol
      };
      
      // Remove null values
      Object.keys(cleanedParams).forEach(key => {
        if (cleanedParams[key] === null || cleanedParams[key] === '') {
          delete cleanedParams[key];
        }
      });
      
      const response = await axios.post(`${API}/ipdr/search`, cleanedParams);
      setRecords(response.data.records);
      setPagination({
        total: response.data.total,
        page: response.data.page,
        page_size: response.data.page_size,
        total_pages: response.data.total_pages
      });
    } catch (error) {
      toast.error('Failed to fetch records');
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = () => {
    setSearchParams({ ...searchParams, page: 1 });
    fetchRecords();
  };

  const handlePageChange = (newPage) => {
    setSearchParams({ ...searchParams, page: newPage });
  };

  const handleAddRecord = async (e) => {
    e.preventDefault();
    try {
      const recordData = {
        ...newRecord,
        session_start_time: new Date().toISOString(),
        source_port: newRecord.source_port ? parseInt(newRecord.source_port) : null,
        destination_port: newRecord.destination_port ? parseInt(newRecord.destination_port) : null,
        bytes_uploaded: parseInt(newRecord.bytes_uploaded) || 0,
        bytes_downloaded: parseInt(newRecord.bytes_downloaded) || 0
      };
      
      await axios.post(`${API}/ipdr/records`, recordData);
      toast.success('Record added successfully');
      setShowAddDialog(false);
      setNewRecord({
        subscriber_id: '',
        subscriber_name: '',
        session_id: '',
        nas_identifier: '',
        source_ip: '',
        destination_ip: '',
        source_port: '',
        destination_port: '',
        translated_ip: '',
        translated_port: '',
        mac_address: '',
        protocol: 'HTTP',
        bytes_uploaded: 0,
        bytes_downloaded: 0,
        location: '',
        authentication_status: 'SUCCESS'
      });
      fetchRecords();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to add record');
    }
  };

  const handleExport = async () => {
    try {
      const response = await axios.get(`${API}/ipdr/export`, {
        params: {
          start_date: searchParams.start_date,
          end_date: searchParams.end_date
        }
      });
      
      const csv = convertToCSV(response.data.records);
      const blob = new Blob([csv], { type: 'text/csv' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `ipdr_records_${new Date().toISOString().split('T')[0]}.csv`;
      a.click();
      toast.success(`Exported ${response.data.count} records`);
    } catch (error) {
      toast.error('Failed to export records');
    }
  };

  const convertToCSV = (records) => {
    if (!records.length) return '';
    
    const headers = Object.keys(records[0]).join(',');
    const rows = records.map(record => 
      Object.values(record).map(val => 
        typeof val === 'string' && val.includes(',') ? `"${val}"` : val
      ).join(',')
    );
    
    return [headers, ...rows].join('\n');
  };

  const formatBytes = (bytes) => {
    if (!bytes) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${(bytes / Math.pow(k, i)).toFixed(2)} ${sizes[i]}`;
  };

  return (
    <div data-testid="ipdr-records-container">
      <div className="mb-8">
        <div className="flex justify-between items-center mb-6">
          <div>
            <h1 className="text-3xl font-bold text-slate-900 mb-2" data-testid="page-title">IPDR Records</h1>
            <p className="text-slate-600" data-testid="page-subtitle">Internet Protocol Detail Records Management</p>
          </div>
          <div className="flex space-x-3">
            <Button onClick={handleExport} variant="outline" className="flex items-center space-x-2" data-testid="export-button">
              <Download className="w-4 h-4" />
              <span>Export</span>
            </Button>
            <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
              <DialogTrigger asChild>
                <Button className="bg-blue-600 hover:bg-blue-700 flex items-center space-x-2" data-testid="add-record-button">
                  <Plus className="w-4 h-4" />
                  <span>Add Record</span>
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto" data-testid="add-record-dialog">
                <DialogHeader>
                  <DialogTitle data-testid="dialog-title">Add New IPDR Record</DialogTitle>
                </DialogHeader>
                <form onSubmit={handleAddRecord} className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label data-testid="subscriber-id-label">Subscriber ID</Label>
                      <Input
                        value={newRecord.subscriber_id}
                        onChange={(e) => setNewRecord({...newRecord, subscriber_id: e.target.value})}
                        required
                        data-testid="subscriber-id-input"
                      />
                    </div>
                    <div>
                      <Label data-testid="subscriber-name-label">Subscriber Name</Label>
                      <Input
                        value={newRecord.subscriber_name}
                        onChange={(e) => setNewRecord({...newRecord, subscriber_name: e.target.value})}
                        required
                        data-testid="subscriber-name-input"
                      />
                    </div>
                    <div>
                      <Label data-testid="session-id-label">Session ID</Label>
                      <Input
                        value={newRecord.session_id}
                        onChange={(e) => setNewRecord({...newRecord, session_id: e.target.value})}
                        required
                        data-testid="session-id-input"
                      />
                    </div>
                    <div>
                      <Label data-testid="nas-identifier-label">NAS Identifier</Label>
                      <Input
                        value={newRecord.nas_identifier}
                        onChange={(e) => setNewRecord({...newRecord, nas_identifier: e.target.value})}
                        required
                        data-testid="nas-identifier-input"
                      />
                    </div>
                    <div>
                      <Label data-testid="source-ip-label">Source IP</Label>
                      <Input
                        value={newRecord.source_ip}
                        onChange={(e) => setNewRecord({...newRecord, source_ip: e.target.value})}
                        required
                        data-testid="source-ip-input"
                      />
                    </div>
                    <div>
                      <Label data-testid="destination-ip-label">Destination IP</Label>
                      <Input
                        value={newRecord.destination_ip}
                        onChange={(e) => setNewRecord({...newRecord, destination_ip: e.target.value})}
                        data-testid="destination-ip-input"
                      />
                    </div>
                    <div>
                      <Label data-testid="source-port-label">Source Port</Label>
                      <Input
                        type="number"
                        value={newRecord.source_port}
                        onChange={(e) => setNewRecord({...newRecord, source_port: e.target.value})}
                        data-testid="source-port-input"
                      />
                    </div>
                    <div>
                      <Label data-testid="destination-port-label">Destination Port</Label>
                      <Input
                        type="number"
                        value={newRecord.destination_port}
                        onChange={(e) => setNewRecord({...newRecord, destination_port: e.target.value})}
                        data-testid="destination-port-input"
                      />
                    </div>
                    <div>
                      <Label data-testid="mac-address-label">MAC Address</Label>
                      <Input
                        value={newRecord.mac_address}
                        onChange={(e) => setNewRecord({...newRecord, mac_address: e.target.value})}
                        data-testid="mac-address-input"
                      />
                    </div>
                    <div>
                      <Label data-testid="translated-ip-label">Translated IP (NAT)</Label>
                      <Input
                        value={newRecord.translated_ip}
                        onChange={(e) => setNewRecord({...newRecord, translated_ip: e.target.value})}
                        placeholder="Optional"
                        data-testid="translated-ip-input"
                      />
                    </div>
                    <div>
                      <Label data-testid="translated-port-label">Translated Port (NAT)</Label>
                      <Input
                        type="number"
                        value={newRecord.translated_port}
                        onChange={(e) => setNewRecord({...newRecord, translated_port: e.target.value})}
                        placeholder="Optional"
                        data-testid="translated-port-input"
                      />
                    </div>
                    <div>
                      <Label data-testid="protocol-label">Protocol</Label>
                      <Select value={newRecord.protocol} onValueChange={(value) => setNewRecord({...newRecord, protocol: value})}>
                        <SelectTrigger data-testid="protocol-select">
                          <SelectValue placeholder="Select Protocol" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="TCP">TCP</SelectItem>
                          <SelectItem value="UDP">UDP</SelectItem>
                          <SelectItem value="HTTP">HTTP</SelectItem>
                          <SelectItem value="HTTPS">HTTPS</SelectItem>
                          <SelectItem value="FTP">FTP</SelectItem>
                          <SelectItem value="OTHER">OTHER</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label data-testid="bytes-uploaded-label">Bytes Uploaded</Label>
                      <Input
                        type="number"
                        value={newRecord.bytes_uploaded}
                        onChange={(e) => setNewRecord({...newRecord, bytes_uploaded: e.target.value})}
                        data-testid="bytes-uploaded-input"
                      />
                    </div>
                    <div>
                      <Label data-testid="bytes-downloaded-label">Bytes Downloaded</Label>
                      <Input
                        type="number"
                        value={newRecord.bytes_downloaded}
                        onChange={(e) => setNewRecord({...newRecord, bytes_downloaded: e.target.value})}
                        data-testid="bytes-downloaded-input"
                      />
                    </div>
                    <div>
                      <Label data-testid="location-label">Location</Label>
                      <Input
                        value={newRecord.location}
                        onChange={(e) => setNewRecord({...newRecord, location: e.target.value})}
                        data-testid="location-input"
                      />
                    </div>
                  </div>
                  <Button type="submit" className="w-full bg-blue-600 hover:bg-blue-700" data-testid="submit-record-button">
                    Add Record
                  </Button>
                </form>
              </DialogContent>
            </Dialog>
          </div>
        </div>

        {/* Search Filters */}
        <div className="bg-white rounded-xl shadow-md p-6 border border-slate-200 mb-6" data-testid="search-filters">
          <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4">
            <div>
              <Label className="text-sm" data-testid="filter-subscriber-label">Subscriber ID</Label>
              <Input
                placeholder="Search subscriber..."
                value={searchParams.subscriber_id}
                onChange={(e) => setSearchParams({...searchParams, subscriber_id: e.target.value})}
                data-testid="filter-subscriber-input"
              />
            </div>
            <div>
              <Label className="text-sm" data-testid="filter-ip-label">Source IP</Label>
              <Input
                placeholder="IP address..."
                value={searchParams.source_ip}
                onChange={(e) => setSearchParams({...searchParams, source_ip: e.target.value})}
                data-testid="filter-ip-input"
              />
            </div>
            <div>
              <Label className="text-sm" data-testid="filter-protocol-label">Protocol</Label>
              <Select value={searchParams.protocol || "all"} onValueChange={(value) => setSearchParams({...searchParams, protocol: value === "all" ? "" : value})}>
                <SelectTrigger data-testid="filter-protocol-select">
                  <SelectValue placeholder="All" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All</SelectItem>
                  <SelectItem value="TCP">TCP</SelectItem>
                  <SelectItem value="UDP">UDP</SelectItem>
                  <SelectItem value="HTTP">HTTP</SelectItem>
                  <SelectItem value="HTTPS">HTTPS</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-sm" data-testid="filter-start-date-label">Start Date</Label>
              <Input
                type="date"
                value={searchParams.start_date}
                onChange={(e) => setSearchParams({...searchParams, start_date: e.target.value})}
                data-testid="filter-start-date-input"
              />
            </div>
            <div>
              <Label className="text-sm" data-testid="filter-end-date-label">End Date</Label>
              <Input
                type="date"
                value={searchParams.end_date}
                onChange={(e) => setSearchParams({...searchParams, end_date: e.target.value})}
                data-testid="filter-end-date-input"
              />
            </div>
          </div>
          <div className="mt-4">
            <Button onClick={handleSearch} className="bg-blue-600 hover:bg-blue-700 flex items-center space-x-2" data-testid="search-button">
              <Search className="w-4 h-4" />
              <span>Search</span>
            </Button>
          </div>
        </div>
      </div>

      {/* Records Table */}
      <div className="bg-white rounded-xl shadow-md border border-slate-200 overflow-hidden" data-testid="records-table-container">
        {loading ? (
          <div className="flex items-center justify-center h-64" data-testid="loading-state">
            <div className="text-slate-600">Loading records...</div>
          </div>
        ) : records.length === 0 ? (
          <div className="flex items-center justify-center h-64" data-testid="empty-state">
            <div className="text-center">
              <Database className="w-12 h-12 text-slate-300 mx-auto mb-3" />
              <p className="text-slate-600">No records found</p>
            </div>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="data-table" data-testid="records-table">
                <thead>
                  <tr>
                    <th data-testid="header-subscriber">Subscriber</th>
                    <th data-testid="header-source-ip">Source IP:Port</th>
                    <th data-testid="header-dest-ip">Dest IP:Port</th>
                    <th data-testid="header-translated">Translated (NAT)</th>
                    <th data-testid="header-protocol">Protocol</th>
                    <th data-testid="header-data">Data (Up/Down)</th>
                    <th data-testid="header-start-time">Start Time</th>
                    <th data-testid="header-end-time">End Time</th>
                    <th data-testid="header-duration">Duration</th>
                    <th data-testid="header-actions">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {records.map((record) => (
                    <tr key={record.id} data-testid={`record-row-${record.id}`}>
                      <td data-testid={`record-subscriber-${record.id}`}>
                        <div>
                          <div className="font-medium text-slate-900">{record.subscriber_name}</div>
                          <div className="text-sm text-slate-500">{record.subscriber_id}</div>
                        </div>
                      </td>
                      <td className="font-mono text-sm" data-testid={`record-ip-${record.id}`}>
                        {record.source_ip}{record.source_port ? `:${record.source_port}` : ''}
                      </td>
                      <td className="font-mono text-sm" data-testid={`record-dest-${record.id}`}>
                        {record.destination_ip || 'N/A'}{record.destination_port ? `:${record.destination_port}` : ''}
                      </td>
                      <td className="font-mono text-xs" data-testid={`record-translated-${record.id}`}>
                        {record.translated_ip ? (
                          <div>
                            <div>{record.translated_ip}</div>
                            {record.translated_port && <div className="text-slate-500">:{record.translated_port}</div>}
                          </div>
                        ) : (
                          <span className="text-slate-400">-</span>
                        )}
                      </td>
                      <td data-testid={`record-protocol-${record.id}`}>
                        <span className="badge badge-info">{record.protocol}</span>
                      </td>
                      <td data-testid={`record-data-${record.id}`}>
                        <div className="text-sm">
                          <div className="text-green-600">↑ {formatBytes(record.bytes_uploaded)}</div>
                          <div className="text-blue-600">↓ {formatBytes(record.bytes_downloaded)}</div>
                        </div>
                      </td>
                      <td className="text-xs" data-testid={`record-start-time-${record.id}`}>
                        {format(new Date(record.session_start_time), 'MMM dd HH:mm:ss')}
                      </td>
                      <td className="text-xs" data-testid={`record-end-time-${record.id}`}>
                        {record.session_end_time ? format(new Date(record.session_end_time), 'MMM dd HH:mm:ss') : '-'}
                      </td>
                      <td className="text-sm" data-testid={`record-duration-${record.id}`}>
                        {record.duration_seconds ? `${record.duration_seconds}s` : '-'}
                      </td>
                      <td>
                        <Dialog>
                          <DialogTrigger asChild>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setSelectedRecord(record)}
                              data-testid={`view-record-${record.id}`}
                            >
                              <Eye className="w-4 h-4" />
                            </Button>
                          </DialogTrigger>
                          <DialogContent data-testid={`record-detail-dialog-${record.id}`}>
                            <DialogHeader>
                              <DialogTitle data-testid="detail-dialog-title">Record Details</DialogTitle>
                            </DialogHeader>
                            {selectedRecord && (
                              <div className="space-y-3" data-testid="record-details">
                                <div className="grid grid-cols-2 gap-2 text-sm">
                                  <div className="text-slate-600">Subscriber:</div>
                                  <div className="font-medium">{selectedRecord.subscriber_name}</div>
                                  <div className="text-slate-600">Subscriber ID:</div>
                                  <div className="font-medium">{selectedRecord.subscriber_id}</div>
                                  <div className="text-slate-600">Session ID:</div>
                                  <div className="font-mono text-xs">{selectedRecord.session_id}</div>
                                  
                                  <div className="col-span-2 border-t border-slate-200 pt-2 mt-2">
                                    <strong>Network Details</strong>
                                  </div>
                                  
                                  <div className="text-slate-600">Source IP:Port:</div>
                                  <div className="font-mono">{selectedRecord.source_ip}:{selectedRecord.source_port || '-'}</div>
                                  <div className="text-slate-600">Destination IP:Port:</div>
                                  <div className="font-mono">{selectedRecord.destination_ip || 'N/A'}:{selectedRecord.destination_port || '-'}</div>
                                  <div className="text-slate-600">Translated IP (NAT):</div>
                                  <div className="font-mono">{selectedRecord.translated_ip || 'N/A'}</div>
                                  <div className="text-slate-600">Translated Port (NAT):</div>
                                  <div className="font-mono">{selectedRecord.translated_port || 'N/A'}</div>
                                  <div className="text-slate-600">Protocol:</div>
                                  <div><span className="badge badge-info">{selectedRecord.protocol}</span></div>
                                  <div className="text-slate-600">MAC Address:</div>
                                  <div className="font-mono">{selectedRecord.mac_address || 'N/A'}</div>
                                  
                                  <div className="col-span-2 border-t border-slate-200 pt-2 mt-2">
                                    <strong>Session Timing</strong>
                                  </div>
                                  
                                  <div className="text-slate-600">Start Time:</div>
                                  <div>{format(new Date(selectedRecord.session_start_time), 'MMM dd, yyyy HH:mm:ss')}</div>
                                  <div className="text-slate-600">End Time:</div>
                                  <div>{selectedRecord.session_end_time ? format(new Date(selectedRecord.session_end_time), 'MMM dd, yyyy HH:mm:ss') : 'Active'}</div>
                                  <div className="text-slate-600">Duration:</div>
                                  <div>{selectedRecord.duration_seconds ? `${selectedRecord.duration_seconds} seconds` : 'N/A'}</div>
                                  
                                  <div className="col-span-2 border-t border-slate-200 pt-2 mt-2">
                                    <strong>Data Transfer</strong>
                                  </div>
                                  
                                  <div className="text-slate-600">Bytes Uploaded:</div>
                                  <div className="text-green-600">{formatBytes(selectedRecord.bytes_uploaded)}</div>
                                  <div className="text-slate-600">Bytes Downloaded:</div>
                                  <div className="text-blue-600">{formatBytes(selectedRecord.bytes_downloaded)}</div>
                                  <div className="text-slate-600">Total Bytes:</div>
                                  <div className="font-medium">{formatBytes(selectedRecord.total_bytes)}</div>
                                  
                                  <div className="col-span-2 border-t border-slate-200 pt-2 mt-2">
                                    <strong>Router & Location</strong>
                                  </div>
                                  
                                  <div className="text-slate-600">NAS Identifier:</div>
                                  <div>{selectedRecord.nas_identifier}</div>
                                  <div className="text-slate-600">Location:</div>
                                  <div>{selectedRecord.location || 'N/A'}</div>
                                  <div className="text-slate-600">Authentication:</div>
                                  <div><span className="badge badge-success">{selectedRecord.authentication_status}</span></div>
                                </div>
                              </div>
                            )}
                          </DialogContent>
                        </Dialog>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="border-t border-slate-200 px-6 py-4 flex items-center justify-between" data-testid="pagination-container">
              <div className="text-sm text-slate-600" data-testid="pagination-info">
                Showing {((pagination.page - 1) * pagination.page_size) + 1} to {Math.min(pagination.page * pagination.page_size, pagination.total)} of {pagination.total} records
              </div>
              <div className="flex space-x-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handlePageChange(pagination.page - 1)}
                  disabled={pagination.page === 1}
                  data-testid="pagination-prev"
                >
                  <ChevronLeft className="w-4 h-4" />
                </Button>
                <div className="flex items-center space-x-2" data-testid="pagination-pages">
                  {Array.from({ length: Math.min(5, pagination.total_pages) }, (_, i) => {
                    let pageNum;
                    if (pagination.total_pages <= 5) {
                      pageNum = i + 1;
                    } else if (pagination.page <= 3) {
                      pageNum = i + 1;
                    } else if (pagination.page >= pagination.total_pages - 2) {
                      pageNum = pagination.total_pages - 4 + i;
                    } else {
                      pageNum = pagination.page - 2 + i;
                    }
                    return (
                      <Button
                        key={pageNum}
                        variant={pagination.page === pageNum ? "default" : "outline"}
                        size="sm"
                        onClick={() => handlePageChange(pageNum)}
                        className={pagination.page === pageNum ? "bg-blue-600 hover:bg-blue-700" : ""}
                        data-testid={`pagination-page-${pageNum}`}
                      >
                        {pageNum}
                      </Button>
                    );
                  })}
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handlePageChange(pagination.page + 1)}
                  disabled={pagination.page === pagination.total_pages}
                  data-testid="pagination-next"
                >
                  <ChevronRight className="w-4 h-4" />
                </Button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default IPDRRecords;
