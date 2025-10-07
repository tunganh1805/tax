import React from 'react';
import { FiSearch, FiFile } from 'react-icons/fi';
import * as XLSX from 'xlsx';
import taxDeclarations from '../../../backend/tax_declarations.json';

function Spinner({ size = 8 }) {
  return (
    <div
      className={`w-${size} h-${size} border-4 border-green-500 border-t-transparent rounded-full animate-spin`}
      style={{
        minWidth: '2rem',
        minHeight: '2rem',
        margin: '0.5rem'
      }}
    />
  );
}

const handleExport = async () => {
  try {
    // Tìm bảng trong DOM gần nhất (nếu có render dạng bảng)
    const table = document.querySelector('table');
    if (!table) return;
    const workbook = XLSX.utils.table_to_book(table, { sheet: 'TraCuu' });
    XLSX.writeFile(workbook, `tra_cuu_to_khai_${new Date().toISOString().slice(0,10)}.xlsx`);
  } catch (e) {
    console.error('Export error:', e);
  }
};

const TaxSearchForm = ({ 
  fromDate, 
  setFromDate, 
  toDate, 
  setToDate, 
  loadingSearch, 
  handleSearch,
  status,
  setStatus,
  taxType,
  setTaxType,
  declarationType,
  setDeclarationType
}) => {
  // Get all tax types for the first dropdown
  const taxTypes = taxDeclarations.map(type => ({
    id: type.id,
    name: type.name
  }));

  // Get declarations for selected tax type
  const selectedTaxType = taxDeclarations.find(type => type.id === taxType);
  const declarations = selectedTaxType ? selectedTaxType.declarations : [];

  return (
    <div className="flex flex-wrap items-end gap-2">
      <div className="flex items-end gap-2">
        <div className="flex flex-col">
          <label htmlFor="fromDate" className="text-xs text-gray-500 mb-1">
            Thời gian
          </label>
          <input
            type="date"
            id="fromDate"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="p-1.5 border border-gray-300 rounded min-w-[120px] h-[32px] text-sm"
            placeholder="Từ ngày"
          />
        </div>
        <span className="text-gray-400 mb-1">-</span>
        <div className="flex flex-col">
          <label htmlFor="toDate" className="text-xs text-gray-500 mb-1">
            &nbsp;
          </label>
          <input
            type="date"
            id="toDate"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="p-1.5 border border-gray-300 rounded min-w-[120px] h-[32px] text-sm"
            placeholder="Đến ngày"
          />
        </div>
      </div>

      <div className="flex items-end gap-2">
        <div className="flex flex-col">
          <label htmlFor="taxType" className="text-xs text-gray-500 mb-1">
            Loại thuế
          </label>
          <select
            id="taxType"
            value={taxType}
            onChange={(e) => {
              setTaxType(Number(e.target.value));
              setDeclarationType(''); // Reset declaration type when tax type changes
            }}
            className="p-1.5 border border-gray-300 rounded min-w-[160px] h-[32px] text-sm"
          >
            <option value="">Tất cả</option>
            {taxTypes.map(type => (
              <option key={type.id} value={type.id}>
                {type.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col">
          <label htmlFor="status" className="text-xs text-gray-500 mb-1">
            Trạng thái
          </label>
          <select
            id="status"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="p-1.5 border border-gray-300 rounded min-w-[140px] h-[32px] text-sm"
          >
            <option value="">Tất cả</option>
            <option value="pending">Chưa hoàn thành</option>
            <option value="completed">Hoàn thành</option>
          </select>
        </div>
      </div>

      <div className="flex items-end gap-2 ml-auto">
        <button
          onClick={handleSearch}
          disabled={loadingSearch}
          className="flex items-center gap-1 bg-green-600 text-white px-4 py-1.5 rounded-lg shadow hover:bg-green-700 transition-colors text-sm font-semibold min-w-[100px] h-[32px] justify-center"
        >
          {loadingSearch ? (
            <Spinner size={5} />
          ) : (
            <>
              <FiSearch size={16} />
              <span>Tra cứu</span>
            </>
          )}
        </button>
        <button
          onClick={handleExport}
          className="flex items-center gap-1 bg-purple-600 text-white px-4 py-1.5 rounded-lg shadow hover:bg-purple-700 transition-colors text-sm font-semibold min-w-[100px] h-[32px] justify-center"
        >
          <FiFile size={16} />
          <span>Xuất</span>
        </button>
      </div>
    </div>
  );
};

export default TaxSearchForm; 