import React from 'react';

const Pagination = ({ 
  currentPage, 
  totalPages, 
  onPageChange, 
  totalItems, 
  itemsPerPage,
  showInfo = true,
  // Tuỳ chọn: hiển thị chọn số dòng/trang
  pageSizeOptions,
  onPageSizeChange,
  variant = 'default'
}) => {
  if (!totalPages || totalPages <= 1) {
    // Nếu chỉ có 1 trang, vẫn có thể hiển thị info hoặc selector nếu được yêu cầu
    if (!showInfo && !pageSizeOptions) return null;
  }

  const startItem = totalItems === 0 ? 0 : (currentPage - 1) * itemsPerPage + 1;
  const endItem = Math.min(currentPage * itemsPerPage, totalItems);

  const getPageNumbers = () => {
    const pages = [];
    const maxVisiblePages = 5;
    
    if (totalPages <= maxVisiblePages) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
      return pages;
    }

    if (currentPage <= 3) {
      pages.push(1, 2, 3, 4, '…', totalPages);
    } else if (currentPage >= totalPages - 2) {
      pages.push(1, '…', totalPages - 3, totalPages - 2, totalPages - 1, totalPages);
    } else {
      pages.push(1, '…', currentPage - 1, currentPage, currentPage + 1, '…', totalPages);
    }
    return pages;
  };

  const baseBtn =
    'inline-flex items-center justify-center border text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed';
  const numBtn = (active) =>
    `${baseBtn} px-3.5 py-2 ${
      active
        ? 'z-10 bg-blue-50 border-blue-500 text-blue-600'
        : 'bg-white border-gray-300 text-gray-600 hover:bg-gray-50'
    }`;
  const iconBtn = `${baseBtn} px-2 py-2 bg-white border-gray-300 text-gray-600 hover:bg-gray-50`;
  const ellipsisCls = 'inline-flex items-center px-3.5 py-2 border border-transparent text-sm text-gray-400';

  const handleChangePage = (page) => {
    if (typeof page !== 'number') return;
    if (page < 1 || page > totalPages || page === currentPage) return;
    onPageChange(page);
  };

  const RowPerPageSelector = () => {
    if (!pageSizeOptions || !onPageSizeChange) return null;
    return (
      <div className="flex items-center space-x-2">
        <span className="text-sm text-gray-600 hidden sm:inline">Hiển thị mỗi trang</span>
        <select
          aria-label="Số dòng mỗi trang"
          className="px-2.5 py-1.5 border border-gray-300 rounded-md bg-white text-sm text-gray-700 hover:border-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
          value={itemsPerPage}
          onChange={(e) => onPageSizeChange(parseInt(e.target.value, 10))}
        >
          {pageSizeOptions.map((opt) => (
            <option key={opt} value={opt}>{opt}</option>
          ))}
        </select>
      </div>
    );
  };

  return (
    <div className={`bg-white px-4 py-3 border-t border-gray-200 ${variant === 'compact' ? 'sm:px-4' : 'sm:px-6'}`}>
      {/* Mobile */}
      <div className="flex items-center justify-between sm:hidden">
        {showInfo ? (
          <p className="text-xs text-gray-600">
            Hiển thị <span className="font-medium">{startItem}</span>–<span className="font-medium">{endItem}</span> / <span className="font-medium">{totalItems}</span>
          </p>
        ) : <span />}
        <div className="flex items-center space-x-2">
          <button
            type="button"
            aria-label="Trang đầu"
            className={iconBtn + ' rounded-md'}
            disabled={currentPage === 1}
            onClick={() => handleChangePage(1)}
            title="Trang đầu"
          >
            «
          </button>
          <button
            type="button"
            aria-label="Trang trước"
            className={iconBtn + ' rounded-md'}
            disabled={currentPage === 1}
            onClick={() => handleChangePage(currentPage - 1)}
            title="Trước"
          >
            ‹
          </button>
          <button
            type="button"
            aria-label="Trang tiếp"
            className={iconBtn + ' rounded-md'}
            disabled={currentPage === totalPages}
            onClick={() => handleChangePage(currentPage + 1)}
            title="Sau"
          >
            ›
          </button>
          <button
            type="button"
            aria-label="Trang cuối"
            className={iconBtn + ' rounded-md'}
            disabled={currentPage === totalPages}
            onClick={() => handleChangePage(totalPages)}
            title="Trang cuối"
          >
            »
          </button>
        </div>
      </div>

      {/* Desktop */}
      <div className="hidden sm:flex sm:items-center sm:justify-between">
        <div className="flex items-center space-x-4">
          {showInfo && (
            <p className="text-sm text-gray-700">
              Hiển thị <span className="font-medium">{startItem}</span>–<span className="font-medium">{endItem}</span> trong tổng số <span className="font-medium">{totalItems}</span> kết quả
            </p>
          )}
          <RowPerPageSelector />
        </div>

        <nav className="relative z-0 inline-flex rounded-md shadow-sm -space-x-px" aria-label="Pagination">
          {/* First */}
          <button
            type="button"
            aria-label="Trang đầu"
            className={`${iconBtn} rounded-l-md`}
            disabled={currentPage === 1}
            onClick={() => handleChangePage(1)}
            title="Trang đầu"
          >
            <svg className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path fillRule="evenodd" d="M11.707 15.707a1 1 0 01-1.414 0L5.586 11l4.707-4.707a1 1 0 011.414 1.414L8.414 11l3.293 3.293a1 1 0 010 1.414z" clipRule="evenodd" />
            </svg>
          </button>
          {/* Prev */}
          <button
            type="button"
            aria-label="Trang trước"
            className={iconBtn}
            disabled={currentPage === 1}
            onClick={() => handleChangePage(currentPage - 1)}
            title="Trước"
          >
            <svg className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path fillRule="evenodd" d="M12.707 15.707a1 1 0 01-1.414 0L6.586 11l4.707-4.707a1 1 0 011.414 1.414L9.414 11l3.293 3.293a1 1 0 010 1.414z" clipRule="evenodd" />
            </svg>
          </button>

          {/* Page numbers */}
          {getPageNumbers().map((page, index) =>
            page === '…' ? (
              <span key={`e-${index}`} className={ellipsisCls} aria-hidden>
                …
              </span>
            ) : (
              <button
                key={page}
                type="button"
                aria-label={`Trang ${page}`}
                className={numBtn(page === currentPage)}
                onClick={() => handleChangePage(page)}
                title={`Trang ${page}`}
              >
                {page}
              </button>
            )
          )}

          {/* Next */}
          <button
            type="button"
            aria-label="Trang tiếp"
            className={iconBtn}
            disabled={currentPage === totalPages}
            onClick={() => handleChangePage(currentPage + 1)}
            title="Sau"
          >
            <svg className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path fillRule="evenodd" d="M7.293 4.293a1 1 0 011.414 0L13.414 9l-4.707 4.707a1 1 0 01-1.414-1.414L10.586 9 7.293 6.707a1 1 0 010-1.414z" clipRule="evenodd" />
            </svg>
          </button>
          {/* Last */}
          <button
            type="button"
            aria-label="Trang cuối"
            className={`${iconBtn} rounded-r-md`}
            disabled={currentPage === totalPages}
            onClick={() => handleChangePage(totalPages)}
            title="Trang cuối"
          >
            <svg className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path fillRule="evenodd" d="M8.293 4.293a1 1 0 010 1.414L5.414 9l2.879 3.293a1 1 0 11-1.586 1.414L2.707 9l4-4a1 1 0 011.586 0zM15.707 4.293a1 1 0 010 1.414L12.828 9l2.879 3.293a1 1 0 11-1.586 1.414L9.707 9l4-4a1 1 0 011.586 0z" clipRule="evenodd" />
            </svg>
          </button>
        </nav>
      </div>
    </div>
  );
};

export default Pagination;
