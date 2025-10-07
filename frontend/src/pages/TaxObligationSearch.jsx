import React, { useState, useEffect } from "react";
import { FiFileText } from "react-icons/fi";
import { useCompany } from "../context/CompanyContext";
import TaxSearchForm from "../components/TaxSearchForm";
import TaxSearchFilters from "../components/TaxSearchFilters";
import TaxSearchResults from "../components/TaxSearchResults";
import taxDeclarationsData from '../../../backend/tax_declarations.json';
import { toast } from 'react-toastify';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import TaxsystemLogin from '../components/TaxsystemLogin';
import * as XLSX from 'xlsx';

// Function to get tax obligations
const getTaxObligations = async () => {
  try {
    const response = await fetch('api/tax/obligations');
    if (!response.ok) {
      throw new Error('Failed to fetch tax obligations');
    }
    const data = await response.json();
    return data;
  } catch (error) {
    console.error('Error fetching tax obligations:', error);
    throw error;
  }
};

// Hàm lấy nhãn kỳ kê khai
function getPeriodLabel(date, periodType) {
  // Kiểm tra đầu vào
  if (!date || !periodType) return '';
  
  // Kiểm tra tính hợp lệ của date
  const d = new Date(date);
  if (isNaN(d.getTime())) return '';
  
  const year = d.getFullYear();
  const month = d.getMonth() + 1;
  
  // Xử lý kỳ kê khai theo năm
  if (periodType.includes('năm')) {
    return `${year}`;
  }
  
  // Xử lý kỳ kê khai theo tháng/quý
  if (periodType.includes('tháng/quý')) {
    // Năm 2025 trở đi kê khai theo tháng
    if (year >= 2025) {
      return `${String(month).padStart(2, '0')}/${year}`;
    }
    // Trước năm 2025 kê khai theo quý
    const quarter = Math.floor((month - 1) / 3) + 1;
    return `Q${quarter}/${year}`;
  }
  
  // Xử lý kỳ kê khai theo quý
  if (periodType.includes('quý')) {
    const quarter = Math.floor((month - 1) / 3) + 1;
    return `Q${quarter}/${year}`;
  }
  
  // Xử lý kỳ kê khai theo tháng
  if (periodType.includes('tháng')) {
    return `${String(month).padStart(2, '0')}/${year}`;
  }
  
  return '';
}

// Hàm tính toán các tờ khai phải nộp dựa trên kỳ kê khai
const calculateTaxDeclarations = (declarations, fromDate, toDate) => {
  const result = [];
  const from = new Date(fromDate);
  const to = new Date(toDate);

  declarations.forEach(declaration => {
    const periodType = (getDescriptionFromName(declaration.to_khai) || 'Tháng/Quý').toLowerCase();
    let periods = [];

    if (periodType.includes('năm')) {
      // Thêm tờ khai năm trước nếu hạn nộp nằm trong khoảng thời gian tra cứu
      const prevYear = from.getFullYear() - 1;
      const prevYearDeadline = new Date(prevYear + 1, 2, 31); // 31/03 năm sau
      if (prevYearDeadline >= from && prevYearDeadline <= to) {
        periods.push({
          startDate: new Date(prevYear, 0, 1),
          endDate: new Date(prevYear, 11, 31),
          deadline: prevYearDeadline
        });
      }

      // Thêm các tờ khai trong khoảng thời gian tra cứu
      for (let year = from.getFullYear(); year <= to.getFullYear(); year++) {
        const startDate = new Date(year, 0, 1);
        const endDate = new Date(year, 11, 31);
        const deadline = new Date(year + 1, 2, 31); // 31/03 năm sau
        if (startDate <= to && endDate >= from) {
          periods.push({ startDate, endDate, deadline });
        }
      }
    } else if (periodType.includes('quý') || periodType.includes('tháng/quý')) {
      // Thêm Q4 năm trước nếu hạn nộp nằm trong khoảng thời gian tra cứu
      const prevYear = from.getFullYear() - 1;
      const prevYearQ4Deadline = new Date(prevYear + 1, 0, 31); // 31/01 năm sau
      if (prevYearQ4Deadline >= from && prevYearQ4Deadline <= to) {
        periods.push({
          startDate: new Date(prevYear, 9, 1), // 1/10
          endDate: new Date(prevYear, 11, 31), // 31/12
          deadline: prevYearQ4Deadline
        });
      }

      // Thêm các tờ khai trong khoảng thời gian tra cứu
      for (let year = from.getFullYear(); year <= to.getFullYear(); year++) {
        const isMonthlyReporting = year >= 2025;
        if (isMonthlyReporting) {
          for (let month = 0; month < 12; month++) {
            const startDate = new Date(year, month, 1);
            const endDate = new Date(year, month + 1, 0);
            const deadline = new Date(year, month + 1, 20);
            if (startDate <= to && endDate >= from) {
              periods.push({ startDate, endDate, deadline });
            }
          }
        } else {
          for (let quarter = 1; quarter <= 4; quarter++) {
            const startDate = new Date(year, (quarter - 1) * 3, 1);
            const endDate = new Date(year, quarter * 3, 0);
            const deadline = new Date(year, quarter * 3, 30);
            if (startDate <= to && endDate >= from) {
              periods.push({ startDate, endDate, deadline });
            }
          }
        }
      }
    } else if (periodType.includes('tháng')) {
      // Thêm tháng 12 năm trước nếu hạn nộp nằm trong khoảng thời gian tra cứu
      const prevYear = from.getFullYear() - 1;
      const prevYearDecDeadline = new Date(prevYear + 1, 0, 20); // 20/01 năm sau
      if (prevYearDecDeadline >= from && prevYearDecDeadline <= to) {
        periods.push({
          startDate: new Date(prevYear, 11, 1), // 1/12
          endDate: new Date(prevYear, 11, 31), // 31/12
          deadline: prevYearDecDeadline
        });
      }

      // Thêm các tờ khai trong khoảng thời gian tra cứu
      for (let year = from.getFullYear(); year <= to.getFullYear(); year++) {
        for (let month = 0; month < 12; month++) {
          const startDate = new Date(year, month, 1);
          const endDate = new Date(year, month + 1, 0);
          const deadline = new Date(year, month + 1, 20);
          if (startDate <= to && endDate >= from) {
            periods.push({ startDate, endDate, deadline });
          }
        }
      }
    }

    periods.forEach(period => {
      const code = getPeriodByDeclarationName(declaration.to_khai);
      // Xác định loại kỳ kê khai thực tế cho từng period
      let actualPeriodType = periodType;
      if (periodType.includes('tháng/quý')) {
        actualPeriodType = (period.endDate.getFullYear() >= 2025) ? 'tháng' : 'quý';
      }
      result.push({
        to_khai: declaration.to_khai,
        code,
        periodLabel: getPeriodLabel(period.endDate, actualPeriodType),
        deadline: period.deadline.toISOString().split('T')[0],
        status: declaration.status || 'Chưa hoàn thành',
      });
    });
  });

  console.log('[DEBUG] Số lượng nghĩa vụ kê khai sinh ra:', result.length, result);
  return result;
};

// Hàm lấy period (mã tờ khai) từ file tax_declarations.json dựa vào tên tờ khai
function getPeriodByDeclarationName(name) {
  if (!name) return '';
  
  // Bỏ phần (00-Hoạt động sản xuất kinh doanh thông thường-) ở cuối
  const cleanName = name.replace(/\(00-[^)]*\)$/, '').trim();
  
  for (const group of taxDeclarationsData) {
    if (Array.isArray(group.declarations)) {
      for (const item of group.declarations) {
        if (!item.name) continue;
        // Chuẩn hóa tên tờ khai để so sánh
        const normalizedInput = cleanName.replace(/[\s\/-]+/g, '').toLowerCase();
        const normalizedJson = item.name.replace(/[\s\/-]+/g, '').toLowerCase();
        
        if (normalizedInput === normalizedJson) {
          return item.period;
        }
      }
    }
  }
  return '';
}

// Hàm lấy mã tờ khai cho bảng tờ khai nộp
function getPeriodForSubmittedDeclaration(name) {
  if (!name) return '';
  
  // Bỏ phần (00-Hoạt động sản xuất kinh doanh thông thường-) ở cuối
  const cleanName = name.replace(/\(00-[^)]*\)$/, '').trim();
  
  // Tìm nhóm thuế TNCN trước
  const tncnGroup = taxDeclarationsData.find(group => 
    group.name === "THUẾ THU NHẬP CÁ NHÂN"
  );
  
  if (tncnGroup && Array.isArray(tncnGroup.declarations)) {
    for (const item of tncnGroup.declarations) {
      if (!item.name) continue;
      
      // Chuẩn hóa tên tờ khai để so sánh
      // Bỏ tất cả dấu cách, dấu gạch ngang, dấu gạch chéo và chuyển về chữ thường
      const normalizedInput = cleanName.replace(/[\s\/-]+/g, '').toLowerCase();
      const normalizedJson = item.name.replace(/[\s\/-]+/g, '').toLowerCase();
      
      if (normalizedInput === normalizedJson) {
        return item.period;
      }
    }
  }
  
  // Nếu không tìm thấy trong nhóm TNCN, tìm trong các nhóm khác
  for (const group of taxDeclarationsData) {
    if (group.name === "THUẾ THU NHẬP CÁ NHÂN") continue; // Bỏ qua nhóm TNCN vì đã tìm ở trên
    
    if (Array.isArray(group.declarations)) {
      for (const item of group.declarations) {
        if (!item.name) continue;
        
        const normalizedInput = cleanName.replace(/[\s\/-]+/g, '').toLowerCase();
        const normalizedJson = item.name.replace(/[\s\/-]+/g, '').toLowerCase();
        
        if (normalizedInput === normalizedJson) {
          return item.period;
        }
      }
    }
  }
  
  return '';
}

// Hàm lấy loại kỳ kê khai (description) từ tên tờ khai trong tax_declarations.json
function getDescriptionFromName(name) {
  if (!name) return '';
  // Bỏ phần (00-...) nếu có
  const cleanName = name.replace(/\(00-[^)]*\)$/, '').trim();
  for (const group of taxDeclarationsData) {
    if (Array.isArray(group.declarations)) {
      for (const item of group.declarations) {
        if (!item.name) continue;
        // Chuẩn hóa tên để so sánh
        const normalizedInput = cleanName.replace(/[\s\/-]+/g, '').toLowerCase();
        const normalizedJson = item.name.replace(/[\s\/-]+/g, '').toLowerCase();
        if (normalizedInput === normalizedJson) {
          return item.description || '';
        }
      }
    }
  }
  console.log('[DEBUG] Không tìm thấy description cho:', name);
  return '';
}

export default function TaxObligationSearch() {
  const { isLoggedIn, currentCompanyAuth, isTaxLoggedIn } = useAuth();
  const [loadingSearch, setLoadingSearch] = useState(false);
  const [searchResults, setSearchResults] = useState([]);
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [selectedTaxType, setSelectedTaxType] = useState("all"); // "all", "gtgt", "tncn"
  const [selectedStatus, setSelectedStatus] = useState("all"); // "all", "completed", "pending"
  const { selectedCompany } = useCompany();
  const [tableData, setTableData] = useState([]);
  const [selectedRows, setSelectedRows] = useState(new Set());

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

    setFromDate(formatDateForInput(startOfYear));
    setToDate(formatDateForInput(today));
  }, []);

  // Filter results based on selected tax type and status
  const getFilteredResults = () => {
    if (!searchResults.length) return [];

    return searchResults.filter(row => {
      // Lọc loại thuế
      const taxGroup = taxDeclarationsData.find(group =>
        group.declarations.some(decl => decl.name === row.to_khai)
      );
      const isGTGT = taxGroup?.name === "THUẾ GIÁ TRỊ GIA TĂNG";
      const isTNCN = taxGroup?.name === "THUẾ THU NHẬP CÁ NHÂN";

      // Lọc theo loại thuế
      if (selectedTaxType === "gtgt" && !isGTGT) return false;
      if (selectedTaxType === "tncn" && !isTNCN) return false;
      if (!isGTGT && !isTNCN) return false; // Chỉ hiện GTGT và TNCN

      // Lọc theo trạng thái
      if (selectedStatus === "completed" && row.status !== "Hoàn thành") return false;
      if (selectedStatus === "pending" && row.status === "Hoàn thành") return false;

      return true;
    });
  };


  // Calculate counts for each tax type
  const getTaxTypeCounts = () => {
    const baseResults = searchResults.filter(row => {
      if (selectedStatus === "completed" && row.status !== "Hoàn thành") return false;
      if (selectedStatus === "pending" && row.status === "Hoàn thành") return false;
      return true;
    });

    let gtgt = 0, tncn = 0;
    baseResults.forEach(row => {
      const taxGroup = taxDeclarationsData.find(group =>
        group.declarations.some(decl => decl.name === row.to_khai)
      );
      if (taxGroup?.name === "THUẾ GIÁ TRỊ GIA TĂNG") gtgt++;
      else if (taxGroup?.name === "THUẾ THU NHẬP CÁ NHÂN") tncn++;
    });

    return { all: gtgt + tncn, gtgt, tncn };
  };

  const handleSearch = async () => {
    setLoadingSearch(true);
    try {
      const response = await getTaxObligations();
      console.log('Raw API response:', response);
      
      if (response && response.data) {
        // Chuyển đổi dữ liệu từ API
        const transformedData = response.data.map((item, index) => ({
          id: index + 1,
          code: item.ma_to_khai || item.maTKhai,
          to_khai: item.to_khai || item.tenTKhai || "Chưa có tên tờ khai",
          loai_ky_ke_khai: item.loai_ky_ke_khai,
          status: item.trang_thai || item.trangThai || 'Chưa hoàn thành',
        }));

        // Tính toán các kỳ phải nộp dựa trên kỳ kê khai
        const calculatedDeclarations = calculateTaxDeclarations(
          transformedData,
          fromDate,
          toDate
        );

        // Xử lý cho bảng dưới (tờ khai đã nộp)
        const formatDate = (dateStr) => {
          if (!dateStr) return "";
          const [year, month, day] = dateStr.split("-");
          return `${day}/${month}/${year}`;
        };

        const formattedFromDate = formatDate(fromDate);
        const formattedToDate = formatDate(toDate);

        const formData = new FormData();
        formData.append('from_date', formattedFromDate);
        formData.append('to_date', formattedToDate);
        formData.append('maTKhai', selectedTaxType);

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
        console.log('Table data response:', res.data);
        
        if (res.data && res.data.table) {
          setTableData(res.data.table);
          
          // Tạo map các tờ khai đã nộp với key là tên tờ khai + kỳ kê khai
          const submittedDeclarations = new Map();
          
          console.log('=== DEBUG: Bắt đầu xử lý tờ khai đã nộp ===');
          console.log('Số lượng tờ khai đã nộp:', res.data.table.length - 1);
          console.log('Headers:', res.data.table[0]); // Log headers để kiểm tra
          
          // Hàm chuẩn hóa tên tờ khai
          const normalizeTaxName = (name) => {
            if (!name) return '';
            return name
              .replace(/\(00-[^)]*\)$/, '') // Bỏ phần (00-Hoạt động sản xuất kinh doanh thông thường-) ở cuối
              .replace(/[\/\-]/g, '') // Bỏ dấu / và -
              .replace(/\s+/g, '') // Bỏ khoảng trắng
              .replace(/[()]/g, '') // Bỏ dấu ngoặc
              .toLowerCase(); // Chuyển về chữ thường
          };

          // Hàm chuẩn hóa kỳ kê khai
          const normalizePeriod = (period) => {
            if (!period) return '';
            return period
              .replace(/\//g, '') // Bỏ dấu /
              .replace(/\s+/g, ''); // Bỏ khoảng trắng
          };
          
          // Tạo map các tờ khai đã nộp
          res.data.table.slice(1).forEach((row, index) => {
            console.log(`\n=== DEBUG: Xử lý dòng ${index + 1} ===`);
            console.log('Row data:', row);
            
            const taxNameIndex = res.data.table[0].findIndex(header => 
              header === 'Tờ khai/Phụ lục' || header === 'Tên tờ khai'
            );
            const periodIndex = res.data.table[0].findIndex(header => 
              header === 'Kỳ kê khai' || header === 'Kỳ tính thuế'
            );
            
            console.log('Tax name index:', taxNameIndex);
            console.log('Period index:', periodIndex);
            
            if (taxNameIndex !== -1 && periodIndex !== -1) {
              const taxName = row[taxNameIndex];
              const period = row[periodIndex];
              
              console.log('Raw tax name:', taxName);
              console.log('Raw period:', period);
              
              if (taxName && period) {
                console.log(`\n=== DEBUG: Chuẩn hóa tờ khai đã nộp ${index + 1} ===`);
                console.log('Tên tờ khai gốc:', taxName);
                console.log('Kỳ kê khai gốc:', period);
                
                const normalizedTaxName = normalizeTaxName(taxName);
                console.log('Tên tờ khai sau khi chuẩn hóa:', normalizedTaxName);
                
                const normalizedPeriod = normalizePeriod(period);
                console.log('Kỳ kê khai sau khi chuẩn hóa:', normalizedPeriod);
                
                const key = `${normalizedTaxName}_${normalizedPeriod}`;
                console.log('Key cuối cùng:', key);
                
                submittedDeclarations.set(key, true);
                
                console.log('=== Danh sách key hiện tại ===');
                console.log(Array.from(submittedDeclarations.keys()));
              } else {
                console.log('Missing tax name or period:', { taxName, period });
              }
            } else {
              console.log('Could not find tax name or period column');
            }
          });
          
          console.log('=== DEBUG: Bắt đầu cập nhật trạng thái tờ khai ===');
          console.log('Số lượng tờ khai cần kiểm tra:', calculatedDeclarations.length);
          console.log('Danh sách key đã nộp:', Array.from(submittedDeclarations.keys()));
          
          // Cập nhật trạng thái cho các tờ khai trong bảng nghĩa vụ
          const updatedDeclarations = calculatedDeclarations.map((declaration, index) => {
            const normalizedTaxName = normalizeTaxName(declaration.to_khai);
            const normalizedPeriod = normalizePeriod(declaration.periodLabel);
            const key = `${normalizedTaxName}_${normalizedPeriod}`;
            
            // Kiểm tra xem tờ khai đã được nộp chưa
            const isSubmitted = submittedDeclarations.has(key);
            
            console.log(`DEBUG: Kiểm tra tờ khai ${index + 1}:`, {
              originalName: declaration.to_khai,
              normalizedName: normalizedTaxName,
              period: declaration.periodLabel,
              normalizedPeriod: normalizedPeriod,
              key: key,
              isSubmitted: isSubmitted,
              matchingKey: Array.from(submittedDeclarations.keys()).find(k => k.includes(normalizedTaxName) || k.includes(normalizedPeriod))
            });
            
            return {
              ...declaration,
              status: isSubmitted ? 'Hoàn thành' : 'Chưa hoàn thành'
            };
          });
          
          console.log('=== DEBUG: Kết quả cuối cùng ===');
          console.log('Số lượng tờ khai đã hoàn thành:', updatedDeclarations.filter(d => d.status === 'Hoàn thành').length);
          console.log('Số lượng tờ khai Chưa hoàn thành:', updatedDeclarations.filter(d => d.status === 'Chưa hoàn thành').length);
          
          setSearchResults(updatedDeclarations);
        } else {
          console.log('No table data in response');
          setTableData([]);
          setSearchResults(calculatedDeclarations);
        }
      } else {
        console.log('No data received from API');
        setSearchResults([]);
      }
    } catch (error) {
      console.error('Error searching tax obligations:', error);
      toast.error('Tra cứu thất bại. Vui lòng thử lại.');
      setSearchResults([]);
      setTableData([]);
    } finally {
      setLoadingSearch(false);
    }
  };

  console.log('[DEBUG] searchResults:', searchResults);

  const filteredResults = getFilteredResults();
  console.log('[DEBUG] filteredResults:', filteredResults);

  const handleExport = () => {
    try {
      const rows = tableData && tableData.length ? tableData : (searchResults || []);
      if (!rows || rows.length === 0) return;
      const ws = XLSX.utils.aoa_to_sheet(rows);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'TraCuuToKhai');
      XLSX.writeFile(wb, `tra_cuu_to_khai_${new Date().toISOString().slice(0,10)}.xlsx`);
    } catch (e) {
      console.error('Export error:', e);
    }
  };

  // Add conditional rendering based on authentication and company selection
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

  return (
    <div className="p-4 h-158 bg-white rounded-lg shadow m-4 flex flex-col gap-2">
      {/* Header */}
      <div className="mb-2">
        <div className="flex items-center mb-2">
          <FiFileText size={20} className="text-green-700 mr-2" />
          <span className="text-base font-semibold tracking-wide">TRA CỨU NGHĨA VỤ KÊ KHAI THUẾ</span>
        </div>

        {/* Search Form */}
        <TaxSearchForm
          fromDate={fromDate}
          setFromDate={setFromDate}
          toDate={toDate}
          setToDate={setToDate}
          loadingSearch={loadingSearch}
          handleSearch={handleSearch}
          status={selectedStatus}
          setStatus={setSelectedStatus}
          taxType={selectedTaxType}
          setTaxType={setSelectedTaxType}
          declarationType=""
          setDeclarationType={() => {}}
        />
      </div>

      {/* Filters */}
      <TaxSearchFilters
        selectedStatus={selectedStatus}
        selectedTaxType={selectedTaxType}
        setSelectedTaxType={setSelectedTaxType}
        taxTypeCounts={getTaxTypeCounts()}
      />

      {/* Results Table */}
      <TaxSearchResults
        searchResults={searchResults}
        getFilteredResults={getFilteredResults}
      />
    </div>
  );
}