import React, { useState, useEffect, useContext } from 'react';
import axios from 'axios';
import { API, AuthContext } from '@/App';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { toast } from 'sonner';
import { Plus, Trash2, Shield } from 'lucide-react';
import { format } from 'date-fns';

const UserManagement = () => {
  const { user: currentUser } = useContext(AuthContext);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [newUser, setNewUser] = useState({
    username: '',
    password: '',
    email: '',
    role: 'operator'
  });

  useEffect(() => {
    fetchUsers();
  }, []);

  const fetchUsers = async () => {
    try {
      const response = await axios.get(`${API}/users`);
      setUsers(response.data);
    } catch (error) {
      toast.error('Failed to fetch users');
    } finally {
      setLoading(false);
    }
  };

  const handleAddUser = async (e) => {
    e.preventDefault();
    try {
      await axios.post(`${API}/users`, newUser);
      toast.success('User created successfully');
      setShowAddDialog(false);
      setNewUser({
        username: '',
        password: '',
        email: '',
        role: 'operator'
      });
      fetchUsers();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to create user');
    }
  };

  const handleDeleteUser = async (userId) => {
    try {
      await axios.delete(`${API}/users/${userId}`);
      toast.success('User deleted successfully');
      fetchUsers();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to delete user');
    }
  };

  const getRoleBadgeColor = (role) => {
    switch (role) {
      case 'super_admin':
        return 'badge-error';
      case 'admin':
        return 'badge-warning';
      case 'operator':
        return 'badge-info';
      case 'auditor':
        return 'badge-success';
      default:
        return 'badge-info';
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64" data-testid="loading-spinner">
        <div className="text-slate-600">Loading users...</div>
      </div>
    );
  }

  return (
    <div data-testid="user-management-container">
      <div className="mb-8">
        <div className="flex justify-between items-center mb-6">
          <div>
            <h1 className="text-3xl font-bold text-slate-900 mb-2" data-testid="page-title">User Management</h1>
            <p className="text-slate-600" data-testid="page-subtitle">Manage system users and roles</p>
          </div>
          <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
            <DialogTrigger asChild>
              <Button className="bg-blue-600 hover:bg-blue-700 flex items-center space-x-2" data-testid="add-user-button">
                <Plus className="w-4 h-4" />
                <span>Add User</span>
              </Button>
            </DialogTrigger>
            <DialogContent data-testid="add-user-dialog">
              <DialogHeader>
                <DialogTitle data-testid="dialog-title">Add New User</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleAddUser} className="space-y-4">
                <div>
                  <Label data-testid="username-label">Username</Label>
                  <Input
                    value={newUser.username}
                    onChange={(e) => setNewUser({...newUser, username: e.target.value})}
                    required
                    data-testid="username-input"
                  />
                </div>
                <div>
                  <Label data-testid="password-label">Password</Label>
                  <Input
                    type="password"
                    value={newUser.password}
                    onChange={(e) => setNewUser({...newUser, password: e.target.value})}
                    required
                    data-testid="password-input"
                  />
                </div>
                <div>
                  <Label data-testid="email-label">Email (Optional)</Label>
                  <Input
                    type="email"
                    value={newUser.email}
                    onChange={(e) => setNewUser({...newUser, email: e.target.value})}
                    data-testid="email-input"
                  />
                </div>
                <div>
                  <Label data-testid="role-label">Role</Label>
                  <Select value={newUser.role} onValueChange={(value) => setNewUser({...newUser, role: value})}>
                    <SelectTrigger data-testid="role-select">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="operator">Operator</SelectItem>
                      <SelectItem value="auditor">Auditor</SelectItem>
                      {currentUser?.role === 'super_admin' && (
                        <>
                          <SelectItem value="admin">Admin</SelectItem>
                          <SelectItem value="super_admin">Super Admin</SelectItem>
                        </>
                      )}
                    </SelectContent>
                  </Select>
                </div>
                <Button type="submit" className="w-full bg-blue-600 hover:bg-blue-700" data-testid="submit-user-button">
                  Create User
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Users Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6" data-testid="users-grid">
        {users.map((user) => (
          <div
            key={user.id}
            className="bg-white rounded-xl shadow-md p-6 border border-slate-200"
            data-testid={`user-card-${user.id}`}
          >
            <div className="flex items-start justify-between mb-4">
              <div className="flex items-center space-x-3">
                <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center">
                  <Shield className="w-6 h-6 text-blue-600" />
                </div>
                <div>
                  <h3 className="font-semibold text-slate-900" data-testid={`user-username-${user.id}`}>{user.username}</h3>
                  <span className={`badge ${getRoleBadgeColor(user.role)}`} data-testid={`user-role-${user.id}`}>
                    {user.role.replace('_', ' ')}
                  </span>
                </div>
              </div>
              {currentUser?.role === 'super_admin' && user.id !== currentUser.id && (
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant="outline" size="sm" className="text-red-600 hover:bg-red-50" data-testid={`delete-user-${user.id}`}>
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent data-testid={`delete-dialog-${user.id}`}>
                    <AlertDialogHeader>
                      <AlertDialogTitle data-testid="delete-dialog-title">Delete User</AlertDialogTitle>
                      <AlertDialogDescription data-testid="delete-dialog-description">
                        Are you sure you want to delete user "{user.username}"? This action cannot be undone.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel data-testid="delete-cancel">Cancel</AlertDialogCancel>
                      <AlertDialogAction
                        onClick={() => handleDeleteUser(user.id)}
                        className="bg-red-600 hover:bg-red-700"
                        data-testid="delete-confirm"
                      >
                        Delete
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              )}
            </div>

            <div className="space-y-2 text-sm">
              {user.email && (
                <div className="flex items-center justify-between py-2 border-t border-slate-100">
                  <span className="text-slate-600" data-testid={`user-email-label-${user.id}`}>Email:</span>
                  <span className="text-slate-900" data-testid={`user-email-${user.id}`}>{user.email}</span>
                </div>
              )}
              <div className="flex items-center justify-between py-2 border-t border-slate-100">
                <span className="text-slate-600" data-testid={`user-status-label-${user.id}`}>Status:</span>
                <span className={`badge ${user.is_active ? 'badge-success' : 'badge-error'}`} data-testid={`user-status-${user.id}`}>
                  {user.is_active ? 'Active' : 'Inactive'}
                </span>
              </div>
              <div className="flex items-center justify-between py-2 border-t border-slate-100">
                <span className="text-slate-600" data-testid={`user-created-label-${user.id}`}>Created:</span>
                <span className="text-slate-900" data-testid={`user-created-${user.id}`}>
                  {format(new Date(user.created_at), 'MMM dd, yyyy')}
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default UserManagement;
