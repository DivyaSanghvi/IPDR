import React, { useState, useContext } from 'react';
import { AuthContext } from '@/App';
import axios from 'axios';
import { API } from '@/App';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { Shield } from 'lucide-react';

const Login = () => {
  const { login } = useContext(AuthContext);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      const response = await axios.post(`${API}/auth/login`, {
        username,
        password
      });

      login(response.data.access_token, response.data.user);
      toast.success('Login successful!');
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 via-blue-50 to-slate-100">
      <div className="w-full max-w-md">
        {/* Logo and Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-20 h-20 bg-blue-600 rounded-2xl mb-4 shadow-lg" data-testid="logo">
            <Shield className="w-10 h-10 text-white" />
          </div>
          <h1 className="text-4xl font-bold text-slate-900 mb-2" data-testid="brand-name">Sanghvi</h1>
          <p className="text-slate-600 text-lg" data-testid="subtitle">IPDR Management System</p>
          <p className="text-sm text-slate-500 mt-2" data-testid="compliance-text">TRAI & DOT Compliant</p>
        </div>

        {/* Login Card */}
        <div className="bg-white rounded-2xl shadow-xl p-8 border border-slate-200" data-testid="login-card">
          <h2 className="text-2xl font-semibold text-slate-900 mb-6" data-testid="login-heading">Sign In</h2>
          
          <form onSubmit={handleSubmit} data-testid="login-form">
            <div className="space-y-5">
              <div>
                <Label htmlFor="username" className="text-slate-700 font-medium" data-testid="username-label">Username</Label>
                <Input
                  id="username"
                  type="text"
                  placeholder="Enter your username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                  className="mt-1.5 h-11"
                  data-testid="username-input"
                />
              </div>

              <div>
                <Label htmlFor="password" className="text-slate-700 font-medium" data-testid="password-label">Password</Label>
                <Input
                  id="password"
                  type="password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="mt-1.5 h-11"
                  data-testid="password-input"
                />
              </div>

              <Button
                type="submit"
                disabled={loading}
                className="w-full h-11 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg"
                data-testid="login-submit-button"
              >
                {loading ? 'Signing in...' : 'Sign In'}
              </Button>
            </div>
          </form>

          <div className="mt-6 pt-6 border-t border-slate-200" data-testid="default-credentials">
            <p className="text-xs text-slate-500 text-center">
              Default credentials: <span className="font-mono font-medium text-slate-700">admin / admin123</span>
            </p>
          </div>
        </div>

        {/* Footer */}
        <p className="text-center text-sm text-slate-500 mt-6" data-testid="footer-text">
          Class A ISP Compliance Solution
        </p>
      </div>
    </div>
  );
};

export default Login;
