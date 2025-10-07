import React, { useState, useRef, useEffect } from "react";
import { FiPlus, FiEdit2, FiTrash2, FiRefreshCw, FiSearch, FiFilter } from "react-icons/fi";
import { useCompany } from "../context/CompanyContext";
import { useAuth } from "../context/AuthContext";
import CompanyFormAdd from "../components/CompanyFormAdd";
import CompanyFormEdit from "../components/CompanyFromEdit";
import axios from "axios";
import { useNavigate } from 'react-router-dom';
import Pagination from "../components/common/Pagination";

export default function Company() {
  const { selectedCompany, setSelectedCompany } = useCompany();
  const { handleCompanyChange } = useAuth();
  const navigate = useNavigate();
  const [highlightedCompany, setHighlightedCompany] = useState(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [selectedCompanies, setSelectedCompanies] = useState([]);
  const [openPeriodModal, setOpenPeriodModal] = useState(false);
  const [selectedCompanyPeriods, setSelectedCompanyPeriods] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterField, setFilterField] = useState("all");
  const [showFilter, setShowFilter] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);

  // Load companies from API (paginated)
  const loadCompanies = async () => {
    try {
      setIsSearching(true);
      const params = new URLSearchParams({
        skip: String((currentPage - 1) * itemsPerPage),
        limit: String(itemsPerPage),
      });
      if (searchTerm) params.append('search', searchTerm);
      if (filterField) params.append('field', filterField);

      const res = await axios.get(`/api/companies?${params.toString()}`);
      const payload = res.data || {};
      const list = payload.data || payload || [];
      setCompanies(list);
      setTotalItems(payload.total ?? list.length ?? 0);
      setTotalPages(payload.total_pages ?? Math.ceil((payload.total ?? list.length ?? 0) / itemsPerPage));
    } catch (err) {
      console.error("Lỗi khi lấy danh sách công ty:", err);
      setCompanies([]);
      setTotalItems(0);
      setTotalPages(1);
    } finally {
      setIsSearching(false);
    }
  };

  useEffect(() => {
    loadCompanies();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentPage, itemsPerPage]);

  // Search companies
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      setCurrentPage(1);
      loadCompanies();
    }, 300);
    return () => clearTimeout(timeoutId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchTerm, filterField]);

  const handleAddCompany = async (newCompany) => {
    try {
      const payload = {
        taxId: newCompany.taxId,
        name: newCompany.name,
        companystartdate: newCompany.companystartdate,
        address: newCompany.address,
        phone: newCompany.phone,
        website: newCompany.website,
        periods: newCompany.periods?.map(p => ({
          ...p,
          startYear: String(p.startYear),
          endYear: String(p.endYear),
        })) || [],
      };
      await axios.post("/api/companies", payload);
      setCurrentPage(1);
      await loadCompanies();
      setIsFormOpen(false);
    } catch (err) {
      alert("Lỗi khi thêm công ty: " + (err.response?.data?.detail || err.message));
      console.error("Lỗi khi thêm công ty:", err);
    }
  };

  const handleEditClick = () => {
    if (selectedCompanies.length !== 1) {
      alert("Vui lòng chọn 1 công ty để sửa!");
      return;
    }
    const company = companies.find(c => c.taxId === selectedCompanies[0]);
    setSelectedCompany(company);
    setIsEditOpen(true);
  };

  const handleEditCompany = async (taxId, updatedCompany) => {
    try {
      await axios.put(`/api/companies/${taxId}`, updatedCompany);
      await loadCompanies();
    } catch (err) {
      alert("Lỗi khi sửa công ty: " + (err.response?.data?.detail || err.message));
      console.error("Lỗi khi sửa công ty:", err);
    }
  };

  const handleDeleteCompany = async (taxId) => {
    try {
      await axios.delete(`/api/companies/${taxId}`);
      await loadCompanies();
    } catch (err) {
      console.error("Lỗi khi xoá công ty:", err);
    }
  };

  const handleDeleteClick = async () => {
    if (selectedCompanies.length === 0) {
      alert("Vui lòng chọn ít nhất 1 công ty để xoá!");
      return;
    }
    if (window.confirm("Bạn có chắc chắn muốn xoá các công ty đã chọn không?")) {
      try {
        for (const taxId of selectedCompanies) {
          await handleDeleteCompany(taxId);
        }
        setSelectedCompanies([]);
      } catch (err) {
        alert("Lỗi khi xoá công ty!");
      }
    }
  };

  const tableRef = useRef(null);

  const handleDoubleClick = (company) => {
    setSelectedCompany(company);
    handleCompanyChange(company.taxId);
    navigate('/tax-login');
  };

  const handleCheckboxChange = (taxId) => {
    setSelectedCompanies((prev) => (prev.includes(taxId) ? prev.filter((id) => id !== taxId) : [...prev, taxId]));
  };

  const handleSelectAll = (event) => {
    if (event.target.checked) {
      setSelectedCompanies(companies.map((company) => company.taxId));
    } else {
      setSelectedCompanies([]);
    }
  };

  const handleClearFilter = () => {
    setSearchTerm("");
    setFilterField("all");
    setShowFilter(false);
    setCurrentPage(1);
  };

  return (
    <div className="p-6 h-12/13 flex flex-col rounded-2xl shadow-md bg-white m-6">
      {/* Header */}
      <div className="mb-4 flex gap-2">
        <h1 className="text-2xl font-bold">Danh sách công ty</h1>
      </div>
      {/* Toolbar with Search and Filter */}
      <div className="flex items-center justify-between mb-4">
        <div className="text-gray-500">Chọn công ty</div>
        <div className="flex items-center gap-3">
          {/* Search Input */}
          <div className="relative">
            <FiSearch className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 text-sm" />
            <input
              type="text"
              placeholder="Tìm kiếm..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-64 pl-8 pr-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              disabled={isSearching}
            />
            {isSearching && (
              <div className="absolute right-3 top-1/2 transform -translate-y-1/2">
                <div className="w-4 h-4 border-2 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
              </div>
            )}
          </div>
          {/* Filter Dropdown */}
          <div className="relative">
            <button
              onClick={() => setShowFilter(!showFilter)}
              className="flex items-center gap-1 px-3 py-2 text-sm bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
            >
              <FiFilter className="text-sm" />
              <span>Filter</span>
            </button>
            {showFilter && (
              <div className="absolute top-full right-0 mt-1 bg-white border border-gray-300 rounded-lg shadow-lg z-20 min-w-[160px]">
                <div className="p-2">
                  <h3 className="text-xs font-medium text-gray-700 mb-2">Tìm theo:</h3>
                  <div className="space-y-1">
                    {[
                      { key: 'all', label: 'Tất cả' },
                      { key: 'taxId', label: 'Mã số thuế' },
                      { key: 'name', label: 'Tên công ty' },
                      { key: 'address', label: 'Địa chỉ' },
                      { key: 'phone', label: 'Điện thoại' },
                      { key: 'website', label: 'Website' },
                    ].map(opt => (
                      <label key={opt.key} className="flex items-center">
                        <input
                          type="radio"
                          name="filterField"
                          value={opt.key}
                          checked={filterField === opt.key}
                          onChange={(e) => setFilterField(e.target.value)}
                          className="mr-2"
                        />
                        <span className="text-xs">{opt.label}</span>
                      </label>
                    ))}
                  </div>
                  <div className="mt-3">
                    <button
                      onClick={handleClearFilter}
                      className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs bg-gray-100 rounded hover:bg-gray-200"
                    >
                      <FiRefreshCw />
                      Reset
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
          {/* Action buttons */}
          <button
            onClick={() => setIsFormOpen(true)}
            className="inline-flex items-center gap-2 px-3 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700"
          >
            <FiPlus /> Thêm công ty
          </button>
          <button
            onClick={handleEditClick}
            className="inline-flex items-center gap-2 px-3 py-2 text-sm bg-yellow-500 text-white rounded-lg hover:bg-yellow-600"
          >
            <FiEdit2 /> Sửa
          </button>
          <button
            onClick={handleDeleteClick}
            className="inline-flex items-center gap-2 px-3 py-2 text-sm bg-red-600 text-white rounded-lg hover:bg-red-700"
          >
            <FiTrash2 /> Xoá
          </button>
        </div>
      </div>

      {/* Table */}
      <div ref={tableRef} className="overflow-auto border border-gray-200 rounded-lg">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-4 py-2">
                <input
                  type="checkbox"
                  onChange={handleSelectAll}
                  checked={selectedCompanies.length === companies.length && companies.length > 0}
                />
              </th>
              <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Mã số thuế</th>
              <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Tên công ty</th>
              <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Thời gian thành lập</th>
              <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Kỳ kê khai</th>
              <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Địa chỉ</th>
              <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Điện thoại</th>
              <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Website</th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {companies.map((company) => (
              <tr key={company.taxId} className="hover:bg-gray-50" onDoubleClick={() => handleDoubleClick(company)}>
                <td className="px-4 py-2">
                  <input
                    type="checkbox"
                    checked={selectedCompanies.includes(company.taxId)}
                    onChange={() => handleCheckboxChange(company.taxId)}
                  />
                </td>
                <td className="px-4 py-2 text-sm text-gray-700">{company.taxId}</td>
                <td className="px-4 py-2 text-sm font-medium text-gray-900">{company.name}</td>
                <td className="px-4 py-2 text-sm text-gray-700">{company.companystartdate ? new Date(company.companystartdate).toLocaleDateString('vi-VN') : ''}</td>
                <td className="px-4 py-2 text-sm text-gray-700">{company.periods?.map(p => p.type).join(', ')}</td>
                <td className="px-4 py-2 text-sm text-gray-700">{company.address}</td>
                <td className="px-4 py-2 text-sm text-gray-700">{company.phone}</td>
                <td className="px-4 py-2 text-sm text-blue-600">{company.website}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {companies.length === 0 && (
          <div className="py-8 text-center text-gray-500">Không có dữ liệu</div>
        )}
      </div>

      {/* Pagination */}
      <div className="mt-4">
        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          totalItems={totalItems}
          itemsPerPage={itemsPerPage}
          onPageChange={setCurrentPage}
          pageSizeOptions={[10, 20, 50]}
          onPageSizeChange={(size) => {
            setItemsPerPage(size);
            setCurrentPage(1);
          }}
        />
      </div>

      {/* Add/Edit Modals */}
      {isFormOpen && (
        <CompanyFormAdd
          onClose={() => setIsFormOpen(false)}
          onSubmit={handleAddCompany}
        />
      )}

      {isEditOpen && selectedCompany && (
        <CompanyFormEdit
          company={selectedCompany}
          onClose={() => setIsEditOpen(false)}
          onSubmit={handleEditCompany}
        />
      )}
    </div>
  );
}
