import React, { useState } from 'react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { toast } from 'react-toastify';
import { useNavigate } from 'react-router-dom';

export default function ChangePassword() {
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [message, setMessage] = useState('');
  const { username, handleLogout } = useAuth(); // Get username and handleLogout from AuthContext
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage('');

    if (newPassword !== confirmNewPassword) {
      setMessage('Mật khẩu mới và xác nhận mật khẩu mới không khớp.');
      toast.error('Mật khẩu mới và xác nhận mật khẩu mới không khớp.');
      return;
    }

    if (!username) {
      setMessage('Không tìm thấy thông tin người dùng. Vui lòng đăng nhập lại.');
      toast.error('Không tìm thấy thông tin người dùng. Vui lòng đăng nhập lại.');
      return;
    }

    try {
      const response = await axios.post('/api/change-password', {
        username: username,
        old_password: oldPassword,
        new_password: newPassword,
      });

      if (response.data.success) {
        setMessage('Mật khẩu đã được thay đổi thành công!');
        // toast.success('Mật khẩu đã được thay đổi thành công!');
        setOldPassword('');
        setNewPassword('');
        setConfirmNewPassword('');
        setTimeout(() => {
          handleLogout(); // Đăng xuất người dùng để điều hướng về màn hình đăng nhập
          navigate('/login');
        }, 2000);
      } else {
        setMessage(response.data.message || 'Đổi mật khẩu thất bại.');
        toast.error(response.data.message || 'Đổi mật khẩu thất bại.');
      }
    } catch (error) {
      console.error('Error changing password:', error);
      const errorMessage = error.response?.data?.detail || 'Đã xảy ra lỗi khi đổi mật khẩu.';
      setMessage(errorMessage);
      toast.error(errorMessage);
    }
  };

  return (
    <div className="flex items-center justify-center min-h-screen bg-gradient-to-br">
      <div className="bg-white p-8 rounded-2xl shadow-xl w-full max-w-2xl transform transition-all duration-300 hover:shadow-2xl">
        <h3 className="text-3xl font-extrabold text-center text-gray-800 mb-6">Đổi Mật Khẩu</h3>
        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1" htmlFor="oldPassword">Mật Khẩu Cũ</label>
            <input
              type="password"
              placeholder="Nhập mật khẩu cũ"
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-300"
              id="oldPassword"
              value={oldPassword}
              onChange={(e) => setOldPassword(e.target.value)}
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1" htmlFor="newPassword">Mật Khẩu Mới</label>
            <input
              type="password"
              placeholder="Nhập mật khẩu mới"
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-300"
              id="newPassword"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1" htmlFor="confirmNewPassword">Xác Nhận Mật Khẩu Mới</label>
            <input
              type="password"
              placeholder="Xác nhận mật khẩu mới"
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-300"
              id="confirmNewPassword"
              value={confirmNewPassword}
              onChange={(e) => setConfirmNewPassword(e.target.value)}
              required
            />
          </div>
          {message && (
            <p className={`mt-4 text-center text-sm font-semibold ${message.includes('thành công') ? 'text-green-600' : 'text-red-600'}`}>
              {message}
            </p>
          )}
          <div className="flex items-center justify-center pt-2">
            <button
              type="submit"
              className="w-full bg-blue-600 text-white py-3 px-4 rounded-lg hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 transition-all duration-300 transform hover:scale-105"
            >
              Đổi Mật Khẩu
            </button>
          </div>
        </form>
      </div>
    </div>
  );
} 