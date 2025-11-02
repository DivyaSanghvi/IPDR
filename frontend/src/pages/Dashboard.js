import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { API } from '@/App';
import { Database, Activity, Users, Calendar } from 'lucide-react';
import { toast } from 'sonner';

const Dashboard = () => {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchStats();
  }, []);

  const fetchStats = async () => {
    try {
      const response = await axios.get(`${API}/dashboard/stats`);
      setStats(response.data);
    } catch (error) {
      toast.error('Failed to fetch dashboard stats');
    } finally {
      setLoading(false);
    }
  };

  const statCards = [
    {
      title: 'Total Records',
      value: stats?.total_records || 0,
      icon: Database,
      color: 'blue',
      testId: 'stat-total-records'
    },
    {
      title: 'Total Data (GB)',
      value: stats?.total_data_gb || 0,
      icon: Activity,
      color: 'green',
      testId: 'stat-total-data'
    },
    {
      title: 'Active Sessions',
      value: stats?.active_sessions || 0,
      icon: Activity,
      color: 'orange',
      testId: 'stat-active-sessions'
    },
    {
      title: 'Unique Subscribers',
      value: stats?.unique_subscribers || 0,
      icon: Users,
      color: 'purple',
      testId: 'stat-unique-subscribers'
    },
    {
      title: 'Records Today',
      value: stats?.records_today || 0,
      icon: Calendar,
      color: 'indigo',
      testId: 'stat-records-today'
    }
  ];

  const colorMap = {
    blue: 'bg-blue-500',
    green: 'bg-green-500',
    orange: 'bg-orange-500',
    purple: 'bg-purple-500',
    indigo: 'bg-indigo-500'
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64" data-testid="loading-spinner">
        <div className="text-slate-600">Loading dashboard...</div>
      </div>
    );
  }

  return (
    <div data-testid="dashboard-container">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-slate-900 mb-2" data-testid="dashboard-title">Dashboard</h1>
        <p className="text-slate-600" data-testid="dashboard-subtitle">IPDR System Overview - TRAI & DOT Compliant</p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.title}
              className="stat-card bg-white rounded-xl shadow-md p-6 border border-slate-200"
              data-testid={card.testId}
            >
              <div className="flex items-start justify-between mb-4">
                <div className={`w-12 h-12 ${colorMap[card.color]} rounded-lg flex items-center justify-center`}>
                  <Icon className="w-6 h-6 text-white" />
                </div>
              </div>
              <h3 className="text-slate-600 text-sm font-medium mb-1" data-testid={`${card.testId}-label`}>{card.title}</h3>
              <p className="text-3xl font-bold text-slate-900" data-testid={`${card.testId}-value`}>
                {typeof card.value === 'number' ? card.value.toLocaleString() : card.value}
              </p>
            </div>
          );
        })}
      </div>

      {/* Information Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Compliance Info */}
        <div className="bg-white rounded-xl shadow-md p-6 border border-slate-200" data-testid="compliance-info">
          <h2 className="text-xl font-semibold text-slate-900 mb-4" data-testid="compliance-title">Compliance Status</h2>
          <div className="space-y-3">
            <div className="flex items-center justify-between py-2 border-b border-slate-100">
              <span className="text-slate-600" data-testid="trai-label">TRAI Guidelines</span>
              <span className="badge badge-success" data-testid="trai-status">Compliant</span>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-slate-100">
              <span className="text-slate-600" data-testid="dot-label">DOT Requirements</span>
              <span className="badge badge-success" data-testid="dot-status">Compliant</span>
            </div>
            <div className="flex items-center justify-between py-2">
              <span className="text-slate-600" data-testid="retention-label">Data Retention</span>
              <span className="badge badge-info" data-testid="retention-status">1 Year Minimum</span>
            </div>
          </div>
        </div>

        {/* System Info */}
        <div className="bg-white rounded-xl shadow-md p-6 border border-slate-200" data-testid="system-info">
          <h2 className="text-xl font-semibold text-slate-900 mb-4" data-testid="system-title">System Information</h2>
          <div className="space-y-3">
            <div className="flex items-center justify-between py-2 border-b border-slate-100">
              <span className="text-slate-600" data-testid="isp-type-label">ISP Type</span>
              <span className="font-medium text-slate-900" data-testid="isp-type-value">Class A</span>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-slate-100">
              <span className="text-slate-600" data-testid="provider-label">Provider</span>
              <span className="font-medium text-slate-900" data-testid="provider-value">Sanghvi</span>
            </div>
            <div className="flex items-center justify-between py-2">
              <span className="text-slate-600" data-testid="system-status-label">System Status</span>
              <span className="badge badge-success" data-testid="system-status-value">Active</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
