import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function SessionExpiredPopup() {
  const navigate = useNavigate();
  const { hideSessionExpiredPopup, handleLogout } = useAuth();

  const handleGoBack = () => {
    hideSessionExpiredPopup();
    handleLogout(); // Ensure all session states are cleared upon going back to login
    navigate('/login');
  };

  return (
    <div className="fixed inset-0 bg-blue-100 bg-opacity-50 flex items-center justify-center z-50">
        <div className="bg-white p-10 rounded-xl shadow-xl text-center w-[450px] max-w-full">
            <h2 className="text-2xl font-bold mb-4">Phiên giao dịch hết hạn.</h2>
            <p className="mb-6 text-base">Vui lòng nhấn nút "Trở lại" để về trang chủ</p>
            <button
            onClick={handleGoBack}
            className="bg-gray-200 text-gray-800 px-6 py-2 rounded-lg hover:bg-gray-300 transition-colors"
            >
            Trở lại
            </button>
        </div>
    </div>      
  );
} 