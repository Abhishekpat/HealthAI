import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart, Lock, Mail, User, Building2 } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import Button from '../common/Button';
import Input from '../common/Input';
import LanguageSelector from '../common/LanguageSelector';

export default function RegisterForm() {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    role: 'ngo' as 'patient' | 'ngo', // Default to NGO since patients are created by NGOs
    ngoName: '',
    age: '',
    gender: '',
    phone: ''
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const { register } = useAuth();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      // Validate required fields
      if (!formData.name || !formData.email || !formData.password) {
        throw new Error('Please fill in all required fields');
      }

      if (formData.role === 'ngo' && !formData.ngoName) {
        throw new Error('Please provide NGO organization name');
      }

      await register(formData);
    } catch (err: any) {
      setError(err.message || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (field: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setFormData(prev => ({ ...prev, [field]: e.target.value }));
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100 py-12">
      <div className="max-w-md w-full space-y-8 p-4 sm:p-8">
        <div className="bg-white rounded-2xl shadow-xl p-6 sm:p-8">
          {/* Header */}
          <div className="text-center mb-8">
            <div className="mx-auto h-16 w-16 bg-blue-600 rounded-full flex items-center justify-center mb-4">
              <Heart className="h-8 w-8 text-white" />
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold text-gray-900">Join HealthAI</h2>
            <p className="mt-2 text-gray-600">Create your health worker account</p>
          </div>

          {/* Language Selector */}
          <div className="mb-6">
            <LanguageSelector />
          </div>

          {/* Note about patient registration */}
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 sm:p-4 mb-6">
            <p className="text-blue-800 text-xs sm:text-sm">
              <strong>Note:</strong> Patient accounts are created by NGO health workers through the dashboard. 
              This form is for registering as a health worker.
            </p>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-6">
            {error && (
              <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-sm">
                <p className="text-red-700 text-sm">{error}</p>
              </div>
            )}

            <Input
              label="Full Name"
              type="text"
              icon={User}
              value={formData.name}
              onChange={handleInputChange('name')}
              required
              placeholder="Enter your full name"
            />

            <Input
              label="Email Address"
              type="email"
              icon={Mail}
              value={formData.email}
              onChange={handleInputChange('email')}
              required
              placeholder="Enter your email"
            />

            <Input
              label="Password"
              type="password"
              icon={Lock}
              value={formData.password}
              onChange={handleInputChange('password')}
              required
              placeholder="Create a password"
            />

            <Input
              label="NGO Organization"
              type="text"
              icon={Building2}
              value={formData.ngoName}
              onChange={handleInputChange('ngoName')}
              required
              placeholder="Enter NGO name"
            />

            <Input
              label="Phone Number"
              type="tel"
              value={formData.phone}
              onChange={handleInputChange('phone')}
              placeholder="Enter your phone number"
            />

            <Button
              type="submit"
              loading={loading}
              className="w-full"
            >
              Create Health Worker Account
            </Button>
          </form>

          {/* Footer */}
          <div className="mt-6 text-center">
            <p className="text-gray-600">
              Already have an account?{' '}
              <Link to="/login" className="text-blue-600 hover:text-blue-700 font-medium">
                Sign in here
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}