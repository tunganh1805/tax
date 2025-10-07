import React from 'react';
import { validateTaxCode } from '../utils/taxCodeUtils';

const TaxSearchResults = ({ searchResults, getFilteredResults }) => {
  const filteredResults = getFilteredResults();

  if (!filteredResults.length) {
    return (
      <div className="bg-white border border-gray-400 rounded-lg p-4 text-center">
        <div className="text-gray-400">Không có dữ liệu</div>
      </div>
    );
  }

  return (
    <div className="flex-1 bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm">
      <div className="p-2 bg-gray-50 border-b border-gray-200">
        <h3 className="text-sm font-semibold text-gray-800">Danh sách nghĩa vụ kê khai thuế</h3>
      </div>

      <div className="overflow-x-auto h-[calc(100%-40px)]">
        <table className="min-w-full bg-white border border-gray-200">
          <thead className="bg-gray-50 sticky top-0">
            <tr>
              <th className="px-2 py-1.5 text-center border-b text-xs font-medium text-gray-600">STT</th>
              <th className="px-2 py-1.5 text-left border-b text-xs font-medium text-gray-600">Tên tờ khai</th>
              <th className="px-2 py-1.5 text-left border-b text-xs font-medium text-gray-600">Mã tờ khai</th>
              <th className="px-2 py-1.5 text-center border-b text-xs font-medium text-gray-600">Kỳ kê khai</th>
              <th className="px-2 py-1.5 text-center border-b text-xs font-medium text-gray-600">Hạn nộp</th>
              <th className="px-2 py-1.5 text-center border-b text-xs font-medium text-gray-600">Trạng thái</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {filteredResults.map((row, index) => (
              <tr
                key={`${row.code}-${row.periodLabel}-${index}`}
                className="hover:bg-gray-50/50 transition-colors duration-150"
              >
                <td className="px-2 py-1.5 text-center border-b text-xs">{index + 1}</td>
                <td className="px-2 py-1.5 text-left border-b text-xs break-words max-w-[300px]">{row.to_khai}</td>
                <td className="px-2 py-1.5 text-left border-b text-xs">{row.code}</td>
                <td className="px-2 py-1.5 text-center border-b text-xs">{row.periodLabel}</td>
                <td className="px-2 py-1.5 text-center border-b text-xs">{row.deadline ? new Date(row.deadline).toLocaleDateString('vi-VN') : '-'}</td>
                <td className="px-2 py-1.5 text-center border-b">
                  <span className={`px-1.5 py-0.5 rounded-full text-xs font-medium ${
                    row.status === 'Hoàn thành' 
                      ? 'bg-green-100 text-green-800'
                      : 'bg-yellow-100 text-yellow-800'
                  }`}>
                    {row.status}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default TaxSearchResults; 