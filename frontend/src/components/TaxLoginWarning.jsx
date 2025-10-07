import React, { useEffect } from 'react';
import { MdWarning, MdInfo, MdClose } from 'react-icons/md';

export default function TaxLoginWarning({ isVisible, onClose }) {
  // Auto-hide after 5 seconds
  useEffect(() => {
    if (isVisible) {
      const timer = setTimeout(() => {
        onClose();
      }, 5000); // 5 seconds

      return () => clearTimeout(timer);
    }
  }, [isVisible, onClose]);

  if (!isVisible) return null;

  return (
    <div className="fixed top-4 right-4 z-50 max-w-sm">
      <div className="bg-white rounded-lg shadow-lg border-l-4 border-yellow-500 p-4">
        <div className="flex items-start gap-3">
          <MdWarning className="text-yellow-500 text-xl mt-0.5 flex-shrink-0" />
          <div className="flex-1">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-semibold text-gray-800">
                Cần đăng nhập TCT
              </h3>
              <button
                onClick={onClose}
                className="text-gray-400 hover:text-gray-600 transition-colors"
              >
                <MdClose size={16} />
              </button>
            </div>
            
            <p className="text-xs text-gray-600 mb-2">
              Để sử dụng chức năng này, bạn cần đăng nhập vào trang Tổng cục Thuế trước.
            </p>
            
            <div className="flex items-start gap-2 text-xs text-gray-500">
              <MdInfo className="text-blue-500 mt-0.5 flex-shrink-0" />
              <p>
                Vui lòng chọn công ty và đăng nhập vào hệ thống TCT để tiếp tục.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
} 