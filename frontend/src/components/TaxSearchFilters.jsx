import React from 'react';

const TaxSearchFilters = ({
  selectedStatus,
  setSelectedStatus,
  selectedTaxType,
  setSelectedTaxType,
  statusCounts,
  taxTypeCounts
}) => {
  return (
    <div className="flex gap-1">
      {/* Tax Type Filter */}
      <div className="flex gap-1">
        <button
          onClick={() => setSelectedTaxType("all")}
          className={`px-3 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap transition-colors flex items-center
            ${selectedTaxType === "all"
              ? 'bg-green-600 text-white'
              : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}
        >
          Tất cả
          <span className={`ml-1.5 px-1.5 py-0.5 rounded-full text-xs font-semibold ${selectedTaxType === 'all' ? 'bg-white/20 text-white'
            : 'bg-gray-200 text-gray-700'}`}>
            {taxTypeCounts?.all || 0}
          </span>
        </button>
        <button
          onClick={() => setSelectedTaxType("gtgt")}
          className={`px-3 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap transition-colors flex items-center
            ${selectedTaxType === "gtgt"
              ? 'bg-green-600 text-white'
              : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}
        >
          GTGT
          <span className={`ml-1.5 px-1.5 py-0.5 rounded-full text-xs font-semibold ${selectedTaxType === 'gtgt' ? 'bg-white/20 text-white'
            : 'bg-gray-200 text-gray-700'}`}>
            {taxTypeCounts?.gtgt || 0}
          </span>
        </button>
        <button
          onClick={() => setSelectedTaxType("tncn")}
          className={`px-3 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap transition-colors flex items-center
            ${selectedTaxType === "tncn"
              ? 'bg-green-600 text-white'
              : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}
        >
          TNCN
          <span className={`ml-1.5 px-1.5 py-0.5 rounded-full text-xs font-semibold ${selectedTaxType === 'tncn' ? 'bg-white/20 text-white'
            : 'bg-gray-200 text-gray-700'}`}>
            {taxTypeCounts?.tncn || 0}
          </span>
        </button>
      </div>
    </div>
  );
};

export default TaxSearchFilters; 