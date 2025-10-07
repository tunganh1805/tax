import React from "react";
import { useCompany } from '../context/CompanyContext';
import { useAuth } from '../context/AuthContext';
import { MdDashboard, MdMail, MdStorage, MdSearch, MdFileDownload, MdFolderOpen, MdLibraryBooks, MdBusiness, MdAccountBalance, MdSettings, MdChevronLeft, MdChevronRight, MdPeople, MdSecurity, MdAdminPanelSettings } from "react-icons/md";
import logo from '../assets/logo.jpg'; // Import the logo
import { NavLink } from 'react-router-dom';
import TaxLoginWarning from './TaxLoginWarning';

export default function Sidebar({ onCollapse }) {
  const [collapsed, setCollapsed] = React.useState(false);
  const [showTaxLoginWarning, setShowTaxLoginWarning] = React.useState(false);
  const { selectedCompany } = useCompany();
  const { isTaxLoggedIn, user } = useAuth();

  const handleCollapse = () => {
    const newCollapsed = !collapsed;
    setCollapsed(newCollapsed);
    onCollapse?.(newCollapsed);
  };

  // Define all menu items
  const menuItems = [
    
    { 
      id: 1,
      label: "Tổng quan", 
      icon: <MdDashboard size={22} />,
      path: "/dashboard",
      requiresTaxLogin: false,
      requiresCompany: false,
      alwaysShow: false
    },
    { 
      id: 2,
      label: "Tải tờ khai thuế", 
      icon: <MdFileDownload size={22} />,
      path: "/tax-declaration",
      requiresTaxLogin: true,
      requiresCompany: true,
      alwaysShow: false
    },
    { 
      id: 3,
      label: "Tra cứu nghĩa vụ kê khai", 
      icon: <MdSearch size={22} />,
      path: "/tax-obligation-search",
      requiresTaxLogin: true,
      requiresCompany: true,
      alwaysShow: false
    },
    { 
      id: 4,
      label: "Nghĩa vụ nộp thuế", 
      icon: <MdAccountBalance size={22} />,
      path: "/tax-payment",
      requiresTaxLogin: true,
      requiresCompany: true,
      alwaysShow: false
    },
    { 
      id: 0,
      label: "Công ty", 
      icon: <MdBusiness size={22} />,
      path: "/companies",
      requiresTaxLogin: false,
      requiresCompany: false,
      alwaysShow: true // This item is always visible
    },
    { 
      id: 5,
      label: "Mở file XML", 
      icon: <MdFolderOpen size={22} />,
      path: "/open-xml", // Assuming a route for opening XML files
      requiresTaxLogin: false,
      requiresCompany: false,
      alwaysShow: true // This item is always visible
    },
    
    // Permission System Menu Items
    { 
      id: 6,
      label: "Phân quyền", 
      icon: <MdSecurity size={22} />,
      path: "/permission-dashboard",
      requiresTaxLogin: false,
      requiresCompany: false,
      alwaysShow: true,
      isPermissionSystem: true
    },
    { 
      id: 7,
      label: "Quản lý người dùng", 
      icon: <MdPeople size={22} />,
      path: "/user-management",
      requiresTaxLogin: false,
      requiresCompany: false,
      alwaysShow: true,
      isPermissionSystem: true
    },
    { 
      id: 8,
      label: "Quản lý vai trò", 
      icon: <MdAdminPanelSettings size={22} />,
      path: "/role-management",
      requiresTaxLogin: false,
      requiresCompany: false,
      alwaysShow: true,
      isPermissionSystem: true
    },
    { 
      id: 9,
      label: "Quản lý quyền", 
      icon: <MdSettings size={22} />,
      path: "/permission-management",
      requiresTaxLogin: false,
      requiresCompany: false,
      alwaysShow: true,
      isPermissionSystem: true
    },
  ];

  // Show all menu items but handle tax login requirements differently
  const isAdmin = (() => {
    try {
      const roles = user?.roles || [];
      return roles.some(r => typeof r === 'string' ? ['super admin','admin'].includes(r.toLowerCase()) : ['super admin','admin'].includes((r?.name||'').toLowerCase()));
    } catch {
      return false;
    }
  })();

  const visibleMenuItems = menuItems
    .filter(item => (item.isPermissionSystem ? isAdmin : true))
    .map(item => {
    const isDisabled = (item.requiresCompany && !selectedCompany) || 
                      (item.requiresTaxLogin && !isTaxLoggedIn);
    
    return {
      ...item,
      isDisabled,
      showWarning: item.requiresTaxLogin && !isTaxLoggedIn
    };
  });

  const handleMenuClick = (item, e) => {
    if (item.showWarning) {
      e.preventDefault();
      setShowTaxLoginWarning(true);
    }
  };

  return (
    <div className={` bg-white text-[#1f1f1f] ${collapsed ? "w-18" : "w-60"} h-screen flex flex-col transition-all duration-300 shadow-lg overflow-hidden`}>
      <button 
        className="flex items-center justify-center p-4 pb-2 shrink-0"
        onClick={handleCollapse}
        title={collapsed ? "Mở rộng menu" : "Thu gọn menu"}
      >
        {!collapsed ? (
          <div className="w-full flex items-center justify-center gap-2 border-b-2 border-gray-300 pb-4">
            <img 
              src="/favicon.png" 
              alt="Logo" 
              className="h-8 w-8 object-cover rounded"
            />
            <img 
              src={logo} 
              alt="BizNext Logo" 
              className="h-8 w-auto object-contain"
            />
          </div>
        ) : (
          <img 
            src="/favicon.png" 
            alt="Logo" 
            className="h-8 w-8 object-cover rounded"
          />
        )}
      </button>

      <div className="flex-1 overflow-y-auto">
        {visibleMenuItems.map((item) => (
          <NavLink
            key={item.id}
            to={item.path}
            onClick={(e) => handleMenuClick(item, e)}
            className={({ isActive }) => 
              `text-sm rounded-3xl m-2 px-4 py-3 cursor-pointer transition flex items-center gap-3 ${
                item.isDisabled 
                  ? 'opacity-50 cursor-not-allowed hover:bg-gray-100' 
                  : 'hover:bg-[#234e98] hover:text-white'
              } ${isActive ? "bg-[#e7eaee]" : ""}`
            }
            title={collapsed ? item.label : undefined}
          >
            <span className={item.isDisabled ? 'text-gray-400' : ''}>{item.icon}</span>
            {!collapsed && (
              <span className={item.isDisabled ? 'text-gray-400' : ''}>
                {item.label}
              </span>
            )}
          </NavLink>
        ))}
      </div>

      {selectedCompany && (
        <div className="px-4">
          <div className="p-4 border-t-2 border-gray-300 text-sm">
            {!collapsed && <>Gói dịch vụ: <b>Advance</b></>}
          </div>
          <div className="p-4 pt-0 text-xs text-[#234e98]">
            {!collapsed && (
              <div className="flex flex-col gap-1">
                <div>{selectedCompany.name}</div>
                <div>MST: {selectedCompany.taxId}</div>
              </div>
            )}
          </div>
        </div>
      )}
      
      <TaxLoginWarning 
        isVisible={showTaxLoginWarning}
        onClose={() => setShowTaxLoginWarning(false)}
      />
    </div>
  );
} 