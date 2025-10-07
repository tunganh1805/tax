import React, { useState, useEffect } from "react";
import axios from "axios";
import { FiSearch, FiFileText, FiDownload, FiFile } from "react-icons/fi";
import { toast } from 'react-toastify';
import taxDeclarations from '../../../backend/tax_declarations.json';
import JSZip from 'jszip';
import { saveAs } from 'file-saver';
import { useAuth } from '../context/AuthContext';
import TaxsystemLogin from '../components/TaxsystemLogin';
import * as XLSX from 'xlsx';

function Spinner({ size = 2 }) {
  return (
    <div
      className={`w-${size} h-${size} border-4 border-blue-50 border-t-transparent rounded-full animate-spin`}
      style={{
        minWidth: '2rem',
        minHeight: '2rem',
        margin: '0.5rem'
      }}
    />
  );
}

export default function RealTaxSearch() {
  const { isLoggedIn, currentCompanyAuth, isTaxLoggedIn } = useAuth();

  if (!isLoggedIn || !currentCompanyAuth) {
    return (
      <div className="flex flex-col items-center justify-center h-full p-8">
        <p className="text-xl font-semibold text-gray-700 mb-4">Vui lòng chọn công ty để sử dụng chức năng này</p>
        <p className="text-gray-500">Bạn cần chọn một công ty trước khi truy cập các chức năng liên quan đến thuế.</p>
      </div>
    );
  }

  if (!isTaxLoggedIn) {
    return <TaxsystemLogin />;
  }

  const [dates, setDates] = useState({ from: "", to: "" });
  const [loadingSearch, setLoadingSearch] = useState(false);
  const [tableData, setTableData] = useState([]);
  const [selectedTaxType, setSelectedTaxType] = useState(0);
  const [transactionCode, setTransactionCode] = useState("");
  const [activeCategory, setActiveCategory] = useState("all");
  const [selectedStatus, setSelectedStatus] = useState("all");
  const [selectedRows, setSelectedRows] = useState(new Set());
  const [categoryCounts, setCategoryCounts] = useState({
    all: 0,
    gtgt: 0,
    tncn: 0,
    tndn: 0,
    bcao: 0,
    other: 0
  });
  const [filteredTableData, setFilteredTableData] = useState([]);
  const [taxCategories, setTaxCategories] = useState([]);

  // Load tax categories on mount
  useEffect(() => {
    console.log('=== Debug: Tax Declarations Data ===');
    console.log('Raw tax declarations:', taxDeclarations);
    
    const categories = [
      { id: 0, name: "Tất cả" },
      ...taxDeclarations.map(category => ({
        id: category.id,
        name: category.name
      }))
    ];
    
    console.log('Processed categories:', categories);
    console.log('Total categories:', categories.length);
    console.log('Total declarations:', taxDeclarations.reduce((acc, cat) => acc + cat.declarations.length, 0));
    
    // Log each category with its declarations
    taxDeclarations.forEach(category => {
      console.log(`\nCategory: ${category.name} (ID: ${category.id})`);
      console.log('Declarations:', category.declarations.map(decl => ({
        id: decl.id,
        code: decl.code,
        name: decl.name
      })));
    });
    
    setTaxCategories(categories);
  }, []);

  // Function to normalize string for comparison
  const normalizeString = (str) => {
    if (!str) return '';
    return str
      .toLowerCase()
      .normalize('NFD') // Tách dấu
      .replace(/[\u0300-\u036f]/g, '') // Xóa dấu
      .replace(/[^a-z0-9]/g, '') // Chỉ giữ lại chữ và số
      .trim();
  };

  // Function to find declaration type from tax_declarations.json
  const findDeclarationType = (declarationName) => {
    if (!declarationName) return 0;
    
    console.log('\n=== Debug: Finding Declaration Type ===');
    console.log('Original name:', declarationName);
    const normalizedSearchName = normalizeString(declarationName);
    console.log('Normalized search name:', normalizedSearchName);
    
    for (const category of taxDeclarations) {
      const foundDeclaration = category.declarations.find(decl => {
        const normalizedDeclName = normalizeString(decl.name);
        console.log('Comparing with:', decl.name);
        console.log('Normalized declaration name:', normalizedDeclName);
        return normalizedSearchName.includes(normalizedDeclName) || 
               normalizedDeclName.includes(normalizedSearchName);
      });
      
      if (foundDeclaration) {
        console.log('Found in category:', category.name);
        console.log('Matched declaration:', foundDeclaration.name);
        return category.id;
      }
    }
    
    console.log('No match found, returning default (0)');
    return 0;
  };

  // Function to determine tax category from declaration name
  const getTaxCategory = (declarationName) => {
    if (!declarationName) return "other";
    const normalizedName = normalizeString(declarationName);

    // Ưu tiên nhận diện các trường hợp đặc biệt trước
    if (normalizedName.includes("baocaotaichinh")) {
      return "bcao";
    }
    if (normalizedName.includes("tndn") || normalizedName.includes("thuethunhapdoanhnghiep")) {
      return "tndn";
    } else if (normalizedName.includes("gtgt") || normalizedName.includes("giatrigiatang")) {
      return "gtgt";
    } else if (normalizedName.includes("tncn") || normalizedName.includes("thunhapcanhan")) {
      return "tncn";
    }
    return "other";
  };

  // Status constants
  const TAX_STATUS = {
    ALL: "all",
    ACCEPTED: "Đã Chấp nhận",
    REJECTED: "Không chấp nhận",
    RECEIVED: "Đã tiếp nhận",
    PROCESSING: "Đang xử lý",
    PENDING: "Chờ xử lý"
  };

  const STATUS_OPTIONS = [
    { value: TAX_STATUS.ALL, label: "Tất cả trạng thái" },
    { value: TAX_STATUS.ACCEPTED, label: "Đã Chấp nhận" },
    { value: TAX_STATUS.REJECTED, label: "Không chấp nhận" },
    { value: TAX_STATUS.RECEIVED, label: "Đã tiếp nhận" },
    { value: TAX_STATUS.PROCESSING, label: "Đang xử lý" },
    { value: TAX_STATUS.PENDING, label: "Chờ xử lý" }
  ];

  // Function to determine status from processing status
  const getStatus = (processingStatus) => {
    if (!processingStatus) return "";
    
    // Kiểm tra cụm "Không chấp nhận" trước
    if (processingStatus.includes("Không chấp nhận")) {
      return TAX_STATUS.REJECTED;
    }
    
    // Sau đó mới kiểm tra các trạng thái khác
    if (processingStatus.includes("chấp nhận")) {
      return TAX_STATUS.ACCEPTED;
    }
    
    if (processingStatus.includes("Đã tiếp nhận")) {
      return TAX_STATUS.RECEIVED;
    }
    
    if (processingStatus.includes("Đang xử lý")) {
      return TAX_STATUS.PROCESSING;
    }
    
    if (processingStatus.includes("Chờ xử lý")) {
      return TAX_STATUS.PENDING;
    }
    
    return "";
  };

  // Update category counts when filtered data changes
  useEffect(() => {
    if (filteredTableData.length > 1) {
      const counts = {
        all: filteredTableData.length - 1, // Subtract header row
        gtgt: 0,
        tncn: 0,
        tndn: 0,
        bcao: 0,
        other: 0
      };

      // Find the index of the declaration name column
      const declarationNameIndex = filteredTableData[0].findIndex(header => 
        header === "Tờ khai/Phụ lục" || header === "Tên tờ khai"
      );

      if (declarationNameIndex !== -1) {
        filteredTableData.slice(1).forEach(row => {
          const category = getTaxCategory(row[declarationNameIndex]);
          counts[category]++;
        });
      }

      setCategoryCounts(counts);
    } else {
      setCategoryCounts({
        all: 0, gtgt: 0, tncn: 0, tndn: 0, bcao: 0, other: 0
      });
    }
  }, [filteredTableData]);

  // Update filtered data when table data, selected status, or selected tax type changes (KHÔNG filter theo navigation bar ở đây)
  useEffect(() => {
    if (tableData.length > 1) {
      let filteredData = tableData;
      // Lọc theo loại tờ khai từ dropdown
      if (selectedTaxType !== 0) {
        const declarationNameIndex = tableData[0].findIndex(header => 
          header === "Tờ khai/Phụ lục" || header === "Tên tờ khai"
        );
        if (declarationNameIndex !== -1) {
          filteredData = [
            filteredData[0],
            ...filteredData.slice(1).filter(row => {
              const declarationName = row[declarationNameIndex];
              const declarationType = findDeclarationType(declarationName);
              return declarationType === selectedTaxType;
            })
          ];
        }
      }
      // Lọc theo trạng thái
      if (selectedStatus !== "all") {
        const statusIndex = tableData[0].findIndex(header => 
          header === "Tiến trình giải quyết hồ sơ (Trạng thái)"
        );
        if (statusIndex !== -1) {
          filteredData = [
            filteredData[0],
            ...filteredData.slice(1).filter(row => 
              getStatus(row[statusIndex]) === selectedStatus
            )
          ];
        }
      }
      // Lọc theo mã giao dịch
      if (transactionCode.trim()) {
        const transactionCodeIndex = tableData[0].findIndex(header => 
          header === "Mã giao dịch"
        );
        if (transactionCodeIndex !== -1) {
          const searchTerm = normalizeString(transactionCode);
          filteredData = [
            filteredData[0],
            ...filteredData.slice(1).filter(row => 
              normalizeString(row[transactionCodeIndex]).includes(searchTerm)
            )
          ];
        }
      }
      setFilteredTableData(filteredData);
    }
  }, [tableData, selectedStatus, selectedTaxType, transactionCode]);

  // Khi render bảng, chỉ lọc theo activeCategory trên filteredTableData
  const getDisplayedData = () => {
    if (activeCategory === 'all' || filteredTableData.length === 0) return filteredTableData;
    const declarationNameIndex = filteredTableData[0]?.findIndex(header =>
      header === "Tờ khai/Phụ lục" || header === "Tên tờ khai"
    );
    if (declarationNameIndex === -1) return filteredTableData;
    return [
      filteredTableData[0],
      ...filteredTableData.slice(1).filter(row => getTaxCategory(row[declarationNameIndex]) === activeCategory)
    ];
  };

  const taxCategorie = [
    { id: "all", label: "Tất cả" },
    { id: "tndn", label: "Thuế TNDN" },
    { id: "gtgt", label: "Thuế GTGT" },
    { id: "tncn", label: "Thuế TNCN" },
    { id: "bcao", label: "Báo cáo tài chính" },
    { id: "other", label: "Khác" }
  ];

  const handleCategoryClick = (categoryId) => {
    setActiveCategory(categoryId);
  };

  // Set default dates on mount
  useEffect(() => {
    const today = new Date();
    const startOfYear = new Date(2025, 0, 1); // 1/1/2025

    const formatDateForInput = (date) => {
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      return `${year}-${month}-${day}`;
    };

    setDates({
      from: formatDateForInput(startOfYear),
      to: formatDateForInput(today)
    });
  }, []);

  const handleSearch = async () => {
    setLoadingSearch(true);
    try {
      const formatDate = (dateStr) => {
        if (!dateStr) return "";
        const [year, month, day] = dateStr.split("-");
        return `${day}/${month}/${year}`;
      };

      const formattedFromDate = formatDate(dates.from);
      const formattedToDate = formatDate(dates.to);

      const formData = new FormData();
      formData.append('from_date', formattedFromDate);
      formData.append('to_date', formattedToDate);
      formData.append('maTKhai', selectedTaxType.toString());

      await axios.post(
        "http://localhost:8000/search",
        formData,
        {
          headers: { 
            "Content-Type": "multipart/form-data"
          },
        }
      );

      const res = await axios.get("http://localhost:8000/display");
      setTableData(res.data.table);
    } catch (err) {
      // alert("Tra cứu thất bại. Vui lòng thử lại.");
      toast.error('Tra cứu thất bại. Vui lòng thử lại.');
    } finally {
      setLoadingSearch(false);
    }
  };

  const handleExport = async () => {
    try {
      const rows = filteredTableData || [];
      if (!rows.length) {
        toast.warning('Không có dữ liệu để xuất');
        return;
      }
      // rows giả định là mảng 2D: [header, ...data]
      const worksheet = XLSX.utils.aoa_to_sheet(rows);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'ToKhaiThue');
      XLSX.writeFile(workbook, `to_khai_thue_${new Date().toISOString().slice(0,10)}.xlsx`);
      toast.success('Xuất Excel thành công');
    } catch (e) {
      console.error('Export error:', e);
      toast.error('Xuất Excel thất bại');
    }
  };

  const handleSelectAll = (e) => {
    if (e.target.checked) {
      // Lấy số lượng dòng dữ liệu (không tính header)
      const allRows = new Set(
        getDisplayedData().slice(1).map((_, idx) => idx)
      );
      setSelectedRows(allRows);
    } else {
      setSelectedRows(new Set());
    }
  };

  const handleSelectRow = (rowIndex) => {
    const newSelectedRows = new Set(selectedRows);
    if (newSelectedRows.has(rowIndex)) {
      newSelectedRows.delete(rowIndex);
    } else {
      newSelectedRows.add(rowIndex);
    }
    setSelectedRows(newSelectedRows);
  };

  const handleDownload = async () => {
    if (selectedRows.size === 0) {
      toast.warning('Vui lòng chọn ít nhất một tờ khai để tải xuống');
      return;
    }

    try {
      toast.info('Đang tải xuống các tờ khai đã chọn...');

      // Get the indices of the required columns
      const headers = getDisplayedData()[0];
      const dataRows = getDisplayedData().slice(1);
      const maGiaoDichIndex = headers.findIndex(h => h === 'Mã giao dịch');
      const tenToKhaiIndex = headers.findIndex(h => h === 'Tờ khai/Phụ lục' || h === 'Tên tờ khai');
      const kyTinhThueIndex = headers.findIndex(h => h === 'Kỳ tính thuế');
      const lanNopIndex = headers.findIndex(h => h === 'Lần nộp');
      const ngayNopIndex = headers.findIndex(h => h === 'Ngày nộp');

      console.log('[DEBUG] Column indices:', {
        maGiaoDichIndex,
        tenToKhaiIndex,
        kyTinhThueIndex,
        lanNopIndex,
        ngayNopIndex
      });

      // Prepare download items
      const downloadItems = Array.from(selectedRows).map(rowIndex => {
        const row = dataRows[rowIndex];
        const item = {
          ma_giao_dich: row[maGiaoDichIndex],
          ten_to_khai: row[tenToKhaiIndex],
          ky_tinh_thue: row[kyTinhThueIndex],
          lan_nop: row[lanNopIndex],
          ngay_nop: row[ngayNopIndex]
        };
        console.log('[DEBUG] Download item:', item);
        return item;
      });

      console.log('[DEBUG] Total items to download:', downloadItems.length);

      // Make the batch download request
      const response = await axios.post(
        'http://localhost:8000/batch-download',
        downloadItems,
        {
          responseType: 'blob',
          headers: {
            'Content-Type': 'application/json'
          },
          onDownloadProgress: (progressEvent) => {
            const percentCompleted = Math.round((progressEvent.loaded * 100) / progressEvent.total);
            console.log('[DEBUG] Download progress:', percentCompleted + '%');
          }
        }
      );

      console.log('[DEBUG] Response headers:', response.headers);
      console.log('[DEBUG] Response size:', response.data.size);

      if (response.data.size === 0) {
        throw new Error('Downloaded file is empty');
      }

      // Create a download link and trigger the download
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'tax_declarations.zip');
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);

      toast.success('Tải xuống thành công!');
    } catch (error) {
      console.error('[ERROR] Download error:', error);
      if (error.response) {
        console.error('[ERROR] Response data:', error.response.data);
        console.error('[ERROR] Response status:', error.response.status);
        console.error('[ERROR] Response headers:', error.response.headers);
      }
      toast.error(error.response?.data?.detail || 'Tải xuống thất bại. Vui lòng thử lại.');
    }
  };

  return (
    <div className="p-4 h-full flex flex-col">
      {/* Header */}
      <div className="mb-2">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center">
            <FiFileText size={24} className="text-[#4680ef] mr-2" />
            <h1 className="text-base font-semibold tracking-wide">TRA CỨU TỜ KHAI THUẾ</h1>
          </div>
        </div>

        {/* Filter row */}
        <div className="bg-white rounded-xl shadow-sm p-4">
          <div className="flex flex-wrap items-end gap-4">
            {/* Thời gian */}
            <div className="flex flex-col w-[280px]">
              <label className="text-xs text-gray-500 mb-1">Thời gian</label>
              <div className="flex items-center gap-2">
                <input
                  type="date"
                  className="p-1.5 border border-gray-300 rounded w-[130px] h-[32px] text-sm"
                  value={dates.from}
                  onChange={(e) => setDates({ ...dates, from: e.target.value })}
                  placeholder="Từ ngày"
                />
                <span className="text-gray-400">-</span>
                <input
                  type="date"
                  className="p-1.5 border border-gray-300 rounded w-[130px] h-[32px] text-sm"
                  value={dates.to}
                  onChange={(e) => setDates({ ...dates, to: e.target.value })}
                  placeholder="Đến ngày"
                />
              </div>
            </div>

            {/* Loại tờ khai */}
            <div className="flex flex-col w-40">
              <label className="text-xs text-gray-500 mb-1">Loại tờ khai</label>
              <select
                value={selectedTaxType}
                onChange={(e) => setSelectedTaxType(Number(e.target.value))}
                className="p-1.5 border border-gray-300 rounded h-[32px] text-sm truncate"
              >
                {taxCategories.map((category) => (
                  <option key={`tax-type-${category.id}`} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Mã giao dịch */}
            <div className="flex flex-col min-w-[150px]">
              <label className="text-xs text-gray-500 mb-1">Mã giao dịch</label>
              <input
                type="text"
                value={transactionCode}
                onChange={(e) => setTransactionCode(e.target.value)}
                className="p-1.5 border border-gray-300 rounded h-[32px] text-sm w-full"
                placeholder="Nhập mã giao dịch"
              />
            </div>

            {/* Status Filter Dropdown */}
            <div className="flex flex-col min-w-[150px]">
              <label className="text-xs text-gray-500 mb-1">Trạng thái</label>
              <select
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value)}
                className="p-1.5 border border-gray-300 rounded h-[32px] text-sm w-full"
              >
                {STATUS_OPTIONS.map(option => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Action Buttons */}
            <div className="flex gap-2 ml-auto">
              <button
                onClick={handleSearch}
                disabled={loadingSearch}
                className="bg-[#4680ef] text-white px-4 py-1.5 rounded-lg text-sm font-semibold min-w-[100px] h-[32px]
                       hover:bg-blue-600 active:bg-blue-700 
                       transition-all duration-300 ease-in-out
                       transform hover:-translate-y-0.5 active:translate-y-0
                       disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0
                       flex items-center justify-center gap-2 shadow-lg shadow-blue-100"
              >
                {loadingSearch ? <Spinner size={2} /> : (
                  <>
                    <FiSearch size={16} />
                    <span>Tra cứu</span>
                  </>
                )}
              </button>
              <button
                onClick={handleDownload}
                disabled={selectedRows.size === 0}
                className="bg-[#4680ef] text-white px-4 py-1.5 rounded-lg text-sm font-semibold min-w-[100px] h-[32px]
                       hover:bg-blue-600 active:bg-blue-700 
                       transition-all duration-300 ease-in-out
                       transform hover:-translate-y-0.5 active:translate-y-0
                       disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0
                       flex items-center justify-center gap-2 shadow-lg shadow-blue-100"
              >
                <FiDownload size={16} />
                <span>Tải xuống</span>
              </button>
              <button
                onClick={handleExport}
                disabled={filteredTableData.length <= 1}
                className="bg-[#4680ef] text-white px-4 py-1.5 rounded-lg text-sm font-semibold min-w-[100px] h-[32px]
                       hover:bg-blue-600 active:bg-blue-700 
                       transition-all duration-300 ease-in-out
                       transform hover:-translate-y-0.5 active:translate-y-0
                       disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0
                       flex items-center justify-center gap-2 shadow-lg shadow-blue-100"
              >
                <FiFile size={16} />
                <span>Xuất</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Navigation Bar */}
      <div className="flex gap-2 mb-2 overflow-x-auto">
        {taxCategorie.map((category) => (
          <button
            key={category.id}
            onClick={() => handleCategoryClick(category.id)}
            className={`px-4 py-2 rounded-xl text-sm font-medium whitespace-nowrap transition-colors flex items-center
              ${activeCategory === category.id 
                ? 'bg-[#4680ef] text-white' 
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}
          >
            {category.label}
            <span className={`ml-2 px-2 py-0.5 rounded-full text-xs ${
              activeCategory === category.id 
                ? 'bg-white/20 text-white' 
                : 'bg-gray-200 text-gray-700'
            }`}>
              {categoryCounts[category.id]}
            </span>
          </button>
        ))}
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl shadow-sm overflow-hidden flex-1">
        {getDisplayedData().length > 0 ? (
          <div className="overflow-x-auto h-full">
            <table className="w-full text-sm text-gray-700">
              <thead className="bg-gray-50 sticky top-0">
                <tr>
                  <th className="px-4 py-2 border-b border-gray-200 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-12">
                    <input
                      type="checkbox"
                      onChange={handleSelectAll}
                      checked={selectedRows.size === getDisplayedData().length - 1}
                      className="w-4 h-4 text-[#4680ef] border-gray-300 rounded focus:ring-[#4680ef]"
                    />
                  </th>
                  {getDisplayedData()[0].map((header, idx) => (
                    <th
                      key={idx}
                      className="px-4 py-2 border-b border-gray-200 text-left text-xs font-medium text-gray-500 uppercase tracking-wider whitespace-normal"
                    >
                      {header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {getDisplayedData().slice(1).map((row, rowIndex) => (
                  <tr key={rowIndex} className="hover:bg-gray-50 transition-colors duration-200">
                    <td className="px-4 py-2 whitespace-nowrap">
                      <input
                        type="checkbox"
                        checked={selectedRows.has(rowIndex)}
                        onChange={() => handleSelectRow(rowIndex)}
                        className="w-4 h-4 text-[#4680ef] border-gray-300 rounded focus:ring-[#4680ef]"
                      />
                    </td>
                    {row.map((cell, cellIndex) => {
                      const isTenToKhai = getDisplayedData()[0][cellIndex] === 'Tờ khai/Phụ lục' || 
                                        getDisplayedData()[0][cellIndex] === 'Tên tờ khai';
                      const maGiaoDichIndex = getDisplayedData()[0].findIndex(h => h === 'Mã giao dịch');
                      const kyTinhThueIndex = getDisplayedData()[0].findIndex(h => h === 'Kỳ tính thuế');
                      const lanNopIndex = getDisplayedData()[0].findIndex(h => h === 'Lần nộp');
                      const ngayNopIndex = getDisplayedData()[0].findIndex(h => h === 'Ngày nộp');
                      
                      const maGiaoDich = row[maGiaoDichIndex];
                      const tenToKhai = cell;
                      const kyTinhThue = row[kyTinhThueIndex];
                      const lanNop = row[lanNopIndex];
                      const ngayNop = row[ngayNopIndex];
                      
                      if (isTenToKhai && maGiaoDich) {
                        const downloadUrl = new URL('http://localhost:8000/download');
                        downloadUrl.searchParams.append('ma_giao_dich', maGiaoDich);
                        if (tenToKhai) downloadUrl.searchParams.append('ten_to_khai', tenToKhai);
                        if (kyTinhThue) downloadUrl.searchParams.append('ky_tinh_thue', kyTinhThue);
                        if (lanNop) downloadUrl.searchParams.append('lan_nop', lanNop);
                        if (ngayNop) downloadUrl.searchParams.append('ngay_nop', ngayNop);
                        
                        return (
                          <td key={cellIndex} className="px-4 py-2 break-words">
                            <a
                              href={downloadUrl.toString()}
                              className="text-[#4680ef] hover:text-blue-800"
                              target="_blank"
                              rel="noopener noreferrer"
                              title="Tải tệp tờ khai về"
                              onClick={(e) => {
                                e.preventDefault();
                                window.open(downloadUrl.toString(), '_blank');
                              }}
                            >
                              {cell}
                            </a>
                          </td>
                        );
                      }
                      return (
                        <td
                          key={cellIndex}
                          className="px-4 py-2 break-words"
                        >
                          {cell}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="text-center text-gray-400 py-8">Không có dữ liệu</div>
        )}
      </div>
    </div>
  );
} 