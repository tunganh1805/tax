import React, { useState, useEffect } from "react";
import { FiX } from "react-icons/fi";
import { MdOutlineEdit, MdDeleteOutline } from "react-icons/md";

const currentYear = new Date().getFullYear();

export default function CompanyFormAdd({ isOpen, onClose, onSubmit }) {
  const [form, setForm] = useState({
    taxId: "",
    companystartdate: "",
    name: "",
    address: "",
    email: "",
    phone: "",
    website: "",
    periods: [],
  });
  const [newPeriod, setNewPeriod] = useState({
    type: "theo_nam",
    startYear: "",
    endYear: "",
  });
  const [editingIndex, setEditingIndex] = useState(null);
  const [showVAT, setShowVAT] = useState(false);
  const [showPIT, setShowPIT] = useState(false);

  const addPeriod = () => {
    const start = parseInt(newPeriod.startYear);
    const end = parseInt(newPeriod.endYear);
    const companyStartYear = parseInt(form.companystartdate);

    if (!form.companystartdate) {
      alert("Vui lòng nhập thời gian thành lập trước");
      return;
    }

    if (isNaN(start) || isNaN(end) || start > end) {
      alert("Năm không hợp lệ.");
      return;
    }

    if (!newPeriod.startYear || !newPeriod.endYear) {
      alert("Vui lòng nhập đầy đủ năm bắt đầu và năm kết thúc.");
      return;
    }

    if (start < companyStartYear || end > currentYear) {
      alert(
        `Thời gian kê khai phải nằm trong khoảng từ năm thành lập (${companyStartYear}) đến năm hiện tại (${currentYear}).`
      );
      return;
    }

    const updated = [];

    form.periods.forEach((period) => {
      // Logic kiểm tra chồng chéo mới: [start, end] inclusive
      if (period.endYear < start || period.startYear > end) {
        updated.push(period);
      } else {
        // Cắt phần bên trái nếu có
        if (period.startYear < start) {
          updated.push({
            startYear: period.startYear,
            endYear: start - 1,
            type: period.type,
          });
        }
        // Cắt phần bên phải nếu có
        if (period.endYear > end) {
          updated.push({
            startYear: end + 1,
            endYear: period.endYear,
            type: period.type,
          });
        }
      }
    });

    updated.push({
      startYear: start,
      endYear: end,
      type: newPeriod.type,
    });

    updated.sort((a, b) => a.startYear - b.startYear);

    setForm((prev) => ({
      ...prev,
      periods: updated,
    }));
    setNewPeriod({ type: "theo_nam", startYear: "", endYear: "" });
  };

  const handleEditPeriod = (period, index) => {
    setEditingIndex(index);
  };

  const handleSaveEdit = (index) => {
    const period = form.periods[index];
    const start = parseInt(period.startYear);
    const end = parseInt(period.endYear);
    const companyStartYear = parseInt(form.companystartdate);

    if (!form.companystartdate) {
      alert("Vui lòng nhập thời gian thành lập trước");
      return;
    }

    if (isNaN(start) || isNaN(end) || start > end) {
      alert("Năm không hợp lệ.");
      return;
    }

    if (!period.startYear || !period.endYear) {
      alert("Vui lòng nhập đầy đủ năm bắt đầu và năm kết thúc.");
      return;
    }

    if (start < companyStartYear || end > currentYear) {
      alert(
        `Thời gian kê khai phải nằm trong khoảng từ năm thành lập (${companyStartYear}) đến năm hiện tại (${currentYear}).`
      );
      return;
    }

    setEditingIndex(null);
  };

  const handleCancelEdit = () => {
    setEditingIndex(null);
  };

  const handleAddNewPeriod = () => {
    setNewPeriod({
      type: "theo_nam",
      startYear: "",
      endYear: "",
    });
    // Add a new empty row and set it to edit mode
    const newIndex = form.periods.length;
    setForm((prev) => ({
      ...prev,
      periods: [
        ...prev.periods,
        {
          startYear: "",
          endYear: "",
          type: "theo_nam",
          isNew: true,
        },
      ],
    }));
    setEditingIndex(newIndex);
  };

  const handleDeletePeriod = (period) => {
    if (
      window.confirm("Bạn có chắc chắn muốn xoá khoảng thời gian này không?")
    ) {
      setForm((prev) => ({
        ...prev,
        periods: prev.periods.filter(
          (p) =>
            !(
              p.startYear === period.startYear &&
              p.endYear === period.endYear &&
              p.type === period.type
            )
        ),
      }));
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (
      !form.taxId ||
      !form.name ||
      !form.address ||
      !form.periods ||
      !form.companystartdate
    ) {
      alert("Vui lòng nhập đầy đủ thông tin công ty.");
      return;
    }

    onSubmit(form);
    setForm({
      taxId: "",
      companystartdate: "",
      name: "",
      address: "",
      email: "",
      phone: "",
      website: "",
      periods: [],
    });
    onClose();
  };

  return (
    <div className={`fixed inset-0 z-50 ${isOpen ? "visible" : "invisible"}`}>
      {/* Overlay */}
      <div
        className={`absolute inset-0 bg-black transition-opacity duration-300 ${
          isOpen ? "opacity-30" : "opacity-0"
        }`}
        onClick={onClose}
      />
      {/* Sliding Sheet */}
      <div
        className={`absolute top-0 right-0 h-full w-[640px] bg-white shadow-lg transform transition-transform duration-300 ease-in-out ${
          isOpen ? "translate-x-0" : "translate-x-full"
        }`}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-2 mx-4 border-b border-gray-300">
          <h2 className="text-xl font-semibold">Thêm công ty mới</h2>
          <button
            onClick={onClose}
            className="p-2 pr-0 hover:bg-gray-100 rounded-full"
          >
            <FiX size={20} />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="h-[calc(100%-50px)] flex flex-col">
          {/* Scrollable content */}
          <div className="flex-grow overflow-y-auto p-4">
            <div className="space-y-6 px-2">
              {/* Section I: Thông tin chung */}
              <div className="bg-gray-50 p-4 rounded-lg">
                <h3 className="text-lg font-semibold mb-4 text-gray-800">I. Thông tin chung</h3>
                <div className="space-y-4">
                  <div className="flex w-full">
                    <div className="w-2/3 pr-4">
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Mã số thuế <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={form.taxId}
                        onChange={(e) => setForm({ ...form, taxId: e.target.value })}
                        className="w-full p-2 border border-gray-300 rounded"
                        placeholder="Nhập mã số thuế"
                      />
                    </div>
                    <div className="w-1/3">
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Thời gian thành lập <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="date"
                        value={form.companystartdate}
                        onChange={(e) => {
                          const dateStr = e.target.value;
                          const year = new Date(dateStr).getFullYear();
                          setForm({ ...form, companystartdate: dateStr });
                          setNewPeriod({ ...newPeriod, startYear: year });
                        }}
                        className="w-full p-2 border border-gray-300 rounded"
                        min="1900-01-01"
                        max={`${currentYear}-12-31`}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Tên công ty <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                      className="w-full p-2 border border-gray-300 rounded"
                      placeholder="Nhập tên công ty"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Địa chỉ <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={form.address}
                      onChange={(e) => setForm({ ...form, address: e.target.value })}
                      className="w-full p-2 border border-gray-300 rounded"
                      placeholder="Nhập địa chỉ"
                    />
                  </div>

                  <div className="flex w-full">
                    <div className="pr-4 w-1/3">
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Số điện thoại
                      </label>
                      <input
                        type="tel"
                        value={form.phone}
                        onChange={(e) => setForm({ ...form, phone: e.target.value })}
                        className="w-full p-2 border border-gray-300 rounded"
                        placeholder="Nhập số điện thoại"
                      />
                    </div>

                    <div className="w-2/3">
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Website
                      </label>
                      <input
                        type="url"
                        value={form.website}
                        onChange={(e) => setForm({ ...form, website: e.target.value })}
                        className="w-full p-2 border border-gray-300 rounded"
                        placeholder="Nhập website"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Section II: Kỳ kê khai */}
              <div className="bg-gray-50 p-4 rounded-lg">
                <h3 className="text-lg font-semibold mb-4 text-gray-800">II. Kỳ kê khai</h3>
                <div className="space-y-4">
                <div className="flex items-center gap-2 mb-4">
                  <input
                    type="checkbox"
                    id="vatCheckbox"
                    checked={showVAT}
                    onChange={(e) => setShowVAT(e.target.checked)}
                    className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                  />
                  <label htmlFor="vatCheckbox" className="text-sm font-semibold text-gray-800">
                    Thuế Giá trị gia tăng
                  </label>
                </div>
                {showVAT && (
                  <div className="mt-4 border border-gray-300 rounded overflow-y-scroll h-42">
                    <table className="min-w-full text-sm text-left table-auto">
                      <thead className="bg-gray-100 border-b border-gray-300">
                        <tr>
                          <th className="px-4 py-2 font-medium text-gray-700">Từ năm</th>
                          <th className="px-4 py-2 font-medium text-gray-700">Đến năm</th>
                          <th className="px-4 py-2 font-medium text-gray-700">Loại kê khai</th>
                          <th className="px-4 py-2 font-medium text-gray-700">Thao tác</th>
                        </tr>
                      </thead>
                      <tbody>
                        {form.periods.map((p, idx) => (
                          <tr key={idx} className="border-b border-gray-300">
                            <td className="px-4 py-2">
                              {editingIndex === idx ? (
                                <input
                                  type="number"
                                  min="1900"
                                  max={currentYear}
                                  value={p.startYear}
                                  onChange={(e) => {
                                    const updatedPeriods = [...form.periods];
                                    updatedPeriods[idx] = {
                                      ...p,
                                      startYear: e.target.value,
                                    };
                                    setForm((prev) => ({
                                      ...prev,
                                      periods: updatedPeriods,
                                    }));
                                  }}
                                  className="w-full p-1 border border-gray-300 rounded"
                                />
                              ) : (
                                p.startYear
                              )}
                            </td>
                            <td className="px-4 py-2">
                              {editingIndex === idx ? (
                                <input
                                  type="number"
                                  min="1900"
                                  max={currentYear}
                                  value={p.endYear}
                                  onChange={(e) => {
                                    const updatedPeriods = [...form.periods];
                                    updatedPeriods[idx] = {
                                      ...p,
                                      endYear: e.target.value,
                                    };
                                    setForm((prev) => ({
                                      ...prev,
                                      periods: updatedPeriods,
                                    }));
                                  }}
                                  className="w-full p-1 border border-gray-300 rounded"
                                />
                              ) : (
                                p.endYear
                              )}
                            </td>
                            <td className="px-4 py-2">
                              {editingIndex === idx ? (
                                <select
                                  value={p.type}
                                  onChange={(e) => {
                                    const updatedPeriods = [...form.periods];
                                    updatedPeriods[idx] = {
                                      ...p,
                                      type: e.target.value,
                                    };
                                    setForm((prev) => ({
                                      ...prev,
                                      periods: updatedPeriods,
                                    }));
                                  }}
                                  className="w-full p-1 border border-gray-300 rounded"
                                >
                                  <option value="theo_quy">Theo quý</option>
                                  <option value="theo_thang">Theo tháng</option>
                                </select>
                              ) : (
                                p.type === "theo_quy"
                                  ? "Theo quý"
                                  : "Theo tháng"
                              )}
                            </td>
                            <td className="px-4 py-2 flex gap-4">
                              {editingIndex === idx ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => handleSaveEdit(idx)}
                                    className="text-green-500 hover:text-green-600 cursor-pointer transition-colors duration-300"
                                  >
                                    <svg
                                      xmlns="http://www.w3.org/2000/svg"
                                      className="h-5 w-5"
                                      viewBox="0 0 20 20"
                                      fill="currentColor"
                                    >
                                      <path
                                        fillRule="evenodd"
                                        d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                                        clipRule="evenodd"
                                      />
                                    </svg>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={handleCancelEdit}
                                    className="text-red-500 hover:text-red-600 cursor-pointer transition-colors duration-300"
                                  >
                                    <svg
                                      xmlns="http://www.w3.org/2000/svg"
                                      className="h-5 w-5"
                                      viewBox="0 0 20 20"
                                      fill="currentColor"
                                    >
                                      <path
                                        fillRule="evenodd"
                                        d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
                                        clipRule="evenodd"
                                      />
                                    </svg>
                                  </button>
                                </>
                              ) : (
                                <>
                                  <button
                                    onClick={() => handleEditPeriod(p, idx)}
                                    className="text-gray-400 hover:text-black cursor-pointer transition-colors duration-300"
                                  >
                                    <MdOutlineEdit size={20} />
                                  </button>
                                  <button
                                    onClick={() => handleDeletePeriod(p)}
                                    className="text-gray-400 hover:text-red-500 cursor-pointer transition-colors duration-300"
                                  >
                                    <MdDeleteOutline size={20} />
                                  </button>
                                </>
                              )}
                            </td>
                          </tr>
                        ))}
                        <tr className="border-b border-gray-300">
                          <td className="px-4 py-2">
                            <button
                              type="button"
                              onClick={handleAddNewPeriod}
                              className="text-green-500 hover:text-green-600 flex items-center gap-1"
                            >
                              <svg
                                xmlns="http://www.w3.org/2000/svg"
                                className="h-5 w-5"
                                viewBox="0 0 20 20"
                                fill="currentColor"
                              >
                                <path
                                  fillRule="evenodd"
                                  d="M10 5a1 1 0 011 1v3h3a1 1 0 110 2h-3v3a1 1 0 11-2 0v-3H6a1 1 0 110-2h3V6a1 1 0 011-1z"
                                  clipRule="evenodd"
                                />
                              </svg>
                              <span>Thêm kỳ kê khai</span>
                            </button>
                          </td>
                          <td className="px-4 py-2"></td>
                          <td className="px-4 py-2"></td>
                          <td className="px-4 py-2"></td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                )}
                <div className="flex items-center gap-2 mb-4">
                  <input
                    type="checkbox"
                    id="pitCheckbox"
                    checked={showPIT}
                    onChange={(e) => setShowPIT(e.target.checked)}
                    className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                  />
                  <label htmlFor="pitCheckbox" className="text-sm font-semibold text-gray-800">
                    Thuế Thu nhập cá nhân
                  </label>
                </div>
                {showPIT && (
                  <div className="mt-4 border border-gray-300 rounded overflow-y-scroll h-42">
                    <table className="min-w-full text-sm text-left table-auto">
                      <thead className="bg-gray-100 border-b border-gray-300">
                        <tr>
                          <th className="px-4 py-2 font-medium text-gray-700">Từ năm</th>
                          <th className="px-4 py-2 font-medium text-gray-700">Đến năm</th>
                          <th className="px-4 py-2 font-medium text-gray-700">Loại kê khai</th>
                          <th className="px-4 py-2 font-medium text-gray-700">Thao tác</th>
                        </tr>
                      </thead>
                      <tbody>
                        {form.periods.map((p, idx) => (
                          <tr key={idx} className="border-b border-gray-300">
                            <td className="px-4 py-2">
                              {editingIndex === idx ? (
                                <input
                                  type="number"
                                  min="1900"
                                  max={currentYear}
                                  value={p.startYear}
                                  onChange={(e) => {
                                    const updatedPeriods = [...form.periods];
                                    updatedPeriods[idx] = {
                                      ...p,
                                      startYear: e.target.value,
                                    };
                                    setForm((prev) => ({
                                      ...prev,
                                      periods: updatedPeriods,
                                    }));
                                  }}
                                  className="w-full p-1 border border-gray-300 rounded"
                                />
                              ) : (
                                p.startYear
                              )}
                            </td>
                            <td className="px-4 py-2">
                              {editingIndex === idx ? (
                                <input
                                  type="number"
                                  min="1900"
                                  max={currentYear}
                                  value={p.endYear}
                                  onChange={(e) => {
                                    const updatedPeriods = [...form.periods];
                                    updatedPeriods[idx] = {
                                      ...p,
                                      endYear: e.target.value,
                                    };
                                    setForm((prev) => ({
                                      ...prev,
                                      periods: updatedPeriods,
                                    }));
                                  }}
                                  className="w-full p-1 border border-gray-300 rounded"
                                />
                              ) : (
                                p.endYear
                              )}
                            </td>
                            <td className="px-4 py-2">
                              {editingIndex === idx ? (
                                <select
                                  value={p.type}
                                  onChange={(e) => {
                                    const updatedPeriods = [...form.periods];
                                    updatedPeriods[idx] = {
                                      ...p,
                                      type: e.target.value,
                                    };
                                    setForm((prev) => ({
                                      ...prev,
                                      periods: updatedPeriods,
                                    }));
                                  }}
                                  className="w-full p-1 border border-gray-300 rounded"
                                >
                                  <option value="theo_quy">Theo quý</option>
                                  <option value="theo_thang">Theo tháng</option>
                                </select>
                              ) : (
                                p.type === "theo_quy"
                                  ? "Theo quý"
                                  : "Theo tháng"
                              )}
                            </td>
                            <td className="px-4 py-2 flex gap-4">
                              {editingIndex === idx ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => handleSaveEdit(idx)}
                                    className="text-green-500 hover:text-green-600 cursor-pointer transition-colors duration-300"
                                  >
                                    <svg
                                      xmlns="http://www.w3.org/2000/svg"
                                      className="h-5 w-5"
                                      viewBox="0 0 20 20"
                                      fill="currentColor"
                                    >
                                      <path
                                        fillRule="evenodd"
                                        d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                                        clipRule="evenodd"
                                      />
                                    </svg>
                                  </button>
                                  <button
                                    onClick={handleCancelEdit}
                                    className="text-red-500 hover:text-red-600 cursor-pointer transition-colors duration-300"
                                  >
                                    <svg
                                      xmlns="http://www.w3.org/2000/svg"
                                      className="h-5 w-5"
                                      viewBox="0 0 20 20"
                                      fill="currentColor"
                                    >
                                      <path
                                        fillRule="evenodd"
                                        d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
                                        clipRule="evenodd"
                                      />
                                    </svg>
                                  </button>
                                </>
                              ) : (
                                <>
                                  <button
                                    onClick={() => handleEditPeriod(p, idx)}
                                    className="text-gray-400 hover:text-black cursor-pointer transition-colors duration-300"
                                  >
                                    <MdOutlineEdit size={20} />
                                  </button>
                                  <button
                                    onClick={() => handleDeletePeriod(p)}
                                    className="text-gray-400 hover:text-red-500 cursor-pointer transition-colors duration-300"
                                  >
                                    <MdDeleteOutline size={20} />
                                  </button>
                                </>
                              )}
                            </td>
                          </tr>
                        ))}
                        <tr className="border-b border-gray-300">
                          <td className="px-4 py-2">
                            <button
                              type="button"
                              onClick={handleAddNewPeriod}
                              className="text-green-500 hover:text-green-600 flex items-center gap-1"
                            >
                              <svg
                                xmlns="http://www.w3.org/2000/svg"
                                className="h-5 w-5"
                                viewBox="0 0 20 20"
                                fill="currentColor"
                              >
                                <path
                                  fillRule="evenodd"
                                  d="M10 5a1 1 0 011 1v3h3a1 1 0 110 2h-3v3a1 1 0 11-2 0v-3H6a1 1 0 110-2h3V6a1 1 0 011-1z"
                                  clipRule="evenodd"
                                />
                              </svg>
                              <span>Thêm kỳ kê khai</span>
                            </button>
                          </td>
                          <td className="px-4 py-2"></td>
                          <td className="px-4 py-2"></td>
                          <td className="px-4 py-2"></td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                )}
                </div>
              </div>
            </div>
          </div>

          {/* Fixed footer */}
          <div className="border-t border-gray-200 p-4 bg-white">
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-gray-700 bg-gray-100 rounded hover:bg-gray-200"
              >
                Hủy bỏ
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-white bg-blue-600 rounded hover:bg-blue-700"
              >
                Xác nhận
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
