import React, { useState } from "react";
import { useAuth } from "../context/AuthContext";
import logo from "../assets/logo.png";
import bgImage from "../assets/bg2.jpg";
import { useNavigate } from 'react-router-dom';

function StartLogin() {
  const [form, setForm] = useState({
    username: "",
    password: "",
    rememberMe: false,
  });
  const [error, setError] = useState("");
  const { setStep, handleLogin } = useAuth();
  const navigate = useNavigate();
  // Add state for managing the view (login, forgot password - email, forgot password - reset)
  const [currentView, setCurrentView] = useState('login'); // 'login', 'forgotPasswordEmail', 'forgotPasswordReset'
  const [emailForReset, setEmailForReset] = useState(''); // State to hold email for reset flow
  const [resetCode, setResetCode] = useState(''); // State to hold the reset code
  const [newPassword, setNewPassword] = useState(''); // State to hold the new password
  const [confirmPassword, setConfirmPassword] = useState(''); // State to hold the confirmed new password

  const handleRegister = (e) => {
    navigate('/register');
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!form.username || !form.password) {
      setError('Vui lòng nhập đầy đủ thông tin đăng nhập.');
      return;
    }
    try {
      const res = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: form.username, password: form.password })
      });
      if (res.ok) {
        const data = await res.json();
        // Lưu token và user
        const token = data.session_token || data.token;
        if (token) localStorage.setItem('authToken', token);
        const userObj = data.user || { username: form.username, role: data.user?.role, roles: data.user?.roles };
        try { localStorage.setItem('user', JSON.stringify(userObj)); } catch {}
        // Đăng nhập thành công + lưu user vào context
        handleLogin(form.username, userObj, token);
        navigate('/companies');
      } else {
        const data = await res.json();
        setError(data.detail || 'Tên đăng nhập hoặc mật khẩu không đúng.');
      }
    } catch (err) {
      setError('Lỗi kết nối máy chủ.');
    }
  };

  // Handler to switch to forgot password view
  const handleForgotPasswordClick = (e) => {
    e.preventDefault();
    setCurrentView('forgotPasswordEmail');
    setError(''); // Clear errors when switching view
  };

  // Handler for submitting email for password reset
  const handleSendResetCode = async (e) => {
    e.preventDefault();
    setError('');
    if (!emailForReset) {
      setError('Vui lòng nhập địa chỉ email.');
      return;
    }
    try {
      const res = await fetch('/api/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: emailForReset })
      });
      if (res.ok) {
        setCurrentView('forgotPasswordReset');
      } else {
        const data = await res.json();
        setError(data.detail || 'Không gửi được mã xác nhận. Vui lòng thử lại.');
      }
    } catch (err) {
      setError('Lỗi kết nối máy chủ.');
    }
  };
  // Handler for submitting the reset code and new password
  const handleResetPassword = async (e) => {
    e.preventDefault();
    setError('');
    if (!resetCode || !newPassword || !confirmPassword) {
      setError('Vui lòng điền đầy đủ thông tin.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Mật khẩu mới và xác nhận mật khẩu không khớp.');
      return;
    }
    try {
      const res = await fetch('/api/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: emailForReset,
          code: resetCode,
          new_password: newPassword
        })
      });
      if (res.ok) {
        setCurrentView('login');
        setEmailForReset('');
        setResetCode('');
        setNewPassword('');
        setConfirmPassword('');
        setError('Đặt lại mật khẩu thành công. Vui lòng đăng nhập.');
      } else {
        const data = await res.json();
        setError(data.detail || 'Không đặt lại được mật khẩu. Vui lòng kiểm tra lại.');
      }
    } catch (err) {
      setError('Lỗi kết nối máy chủ.');
    }
  };

  // Load remembered username if exists
  React.useEffect(() => {
    const rememberedUser = localStorage.getItem("rememberedUser");
    if (rememberedUser) {
      setForm((prev) => ({
        ...prev,
        username: rememberedUser,
        rememberMe: true,
      }));
    }
  }, []);

  return (
    <div className="w-full h-screen flex">
      <div className="flex w-full overflow-hidden">
        {/* Left side - Form Area */}
        <div className="w-1/2 p-8 flex flex-col justify-center">
          {/* Logo */}
          <div className="flex items-center justify-center mb-4">
            <img src={logo} alt="logo" className="w-auto h-24" />
          </div>

          {/* --- Conditional Rendering of Forms --- */}

          {currentView === 'login' && (
            /* Form dang nhap */
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded-xl text-sm">
                  {error}
                </div>
              )}

              <div className="space-y-2">
                <label
                  htmlFor="username"
                  className="block text-sm font-medium text-gray-700"
                >
                  Tên đăng nhập
                </label>
                <input
                  id="username"
                  type="text"
                  value={form.username}
                  onChange={(e) => {
                    setError("");
                    setForm({ ...form, username: e.target.value });
                  }}
                  className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
                  placeholder="Nhập tên đăng nhập"
                />
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="password"
                  className="block text-sm font-medium text-gray-700"
                >
                  Mật khẩu
                </label>
                <input
                  id="password"
                  type="password"
                  value={form.password}
                  onChange={(e) => {
                    setError("");
                    setForm({ ...form, password: e.target.value });
                  }}
                  className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
                  placeholder="Nhập mật khẩu"
                />
              </div>

              <div className="flex items-center justify-between">
                <div className="flex items-center">
                  <input
                    id="remember"
                    type="checkbox"
                    checked={form.rememberMe}
                    onChange={(e) =>
                      setForm({ ...form, rememberMe: e.target.checked })
                    }
                    className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                  />
                  <label
                    htmlFor="remember"
                    className="ml-2 block text-sm text-gray-600"
                  >
                    Lưu thông tin đăng nhập
                  </label>
                </div>
                {/* Modified link to handle forgot password click */}
                <a href="#" onClick={handleForgotPasswordClick} className="text-sm text-blue-600 hover:underline">
                  Quên mật khẩu?
                </a>
              </div>

              <button
                type="submit"
                className="w-full bg-blue-600 text-white py-3 px-4 rounded-xl hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 transition-all duration-200 font-medium text-sm"
              >
                Đăng nhập
              </button>
              <div className="flex items-center justify-center w-full">
                <div className="flex-grow border-t border-gray-300"></div>
                <span className="px-4 text-gray-500 text-sm">OR</span>
                <div className="flex-grow border-t border-gray-300"></div>
              </div>
              <button
              type="submit"
                className="w-full border bg-white text-black py-3 px-4 rounded-xl  hover:bg-gray-100 transition-all duration-200 font-medium text-sm">
                Đăng nhập với Google
              </button>
              <div className="flex justify-center gap-4  items-center text-gray-600">
                <div className=" font-medium text-sm">Bạn chưa có tài khoản ?</div>
                <button
                  type="button"
                  onClick={handleRegister}
                  className=" underline transition-all duration-200 font-medium text-sm hover:text-black cursor-pointer"
                >
                  Đăng ký ngay
                </button>
              </div>
            </form>
          )}

          {currentView === 'forgotPasswordEmail' && (
            /* Form to enter email for password reset */
            <form onSubmit={handleSendResetCode} className="space-y-4">
               <h2 className="text-xl font-bold text-gray-900 text-center">Quên mật khẩu</h2>
               {error && (
                <div className="bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded-xl text-sm">
                  {error}
                </div>
              )}
              <p className="text-sm text-gray-600 text-center">
                Vui lòng nhập địa chỉ email đã đăng ký tài khoản của bạn.
                Chúng tôi sẽ gửi mã xác nhận đến email này.
              </p>
              <div className="space-y-2">
                <label htmlFor="emailForReset" className="block text-sm font-medium text-gray-700">
                  Email
                </label>
                <input
                  id="emailForReset"
                  type="email"
                  value={emailForReset}
                  onChange={(e) => setEmailForReset(e.target.value)}
                  className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
                  placeholder="Nhập email của bạn"
                />
              </div>
              <button
                type="submit"
                className="w-full bg-blue-600 text-white py-3 px-4 rounded-xl hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 transition-all duration-200 font-medium text-sm"
              >
                Gửi mã xác nhận
              </button>
              <button
                type="button"
                onClick={() => { setCurrentView('login'); setError(''); setEmailForReset(''); }}
                className="w-full text-blue-600 py-3 px-4 rounded-xl hover:underline transition-all duration-200 font-medium text-sm"
              >
                Quay lại đăng nhập
              </button>
            </form>
          )}

          {currentView === 'forgotPasswordReset' && (
            /* Form to enter reset code and new password */
            <form onSubmit={handleResetPassword} className="space-y-4">
              <h2 className="text-xl font-bold text-gray-900 text-center">Đặt lại mật khẩu</h2>
              {error && (
                <div className="bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded-xl text-sm">
                  {error}
                </div>
              )}
              <p className="text-sm text-gray-600 text-center">
                Vui lòng nhập mã xác nhận từ email và mật khẩu mới của bạn.
              </p>
              <div className="space-y-2">
                <label htmlFor="resetCode" className="block text-sm font-medium text-gray-700">
                  Mã xác nhận
                </label>
                <input
                  id="resetCode"
                  type="text"
                  value={resetCode}
                  onChange={(e) => setResetCode(e.target.value)}
                  className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
                  placeholder="Nhập mã xác nhận"
                />
              </div>
              <div className="space-y-2">
                <label htmlFor="newPassword" className="block text-sm font-medium text-gray-700">
                  Mật khẩu mới
                </label>
                <input
                  id="newPassword"
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
                  placeholder="Nhập mật khẩu mới"
                />
              </div>
              <div className="space-y-2">
                <label htmlFor="confirmPassword" className="block text-sm font-medium text-gray-700">
                  Xác nhận mật khẩu mới
                </label>
                <input
                  id="confirmPassword"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
                  placeholder="Nhập lại mật khẩu mới"
                />
              </div>
               <button
                type="submit"
                className="w-full bg-blue-600 text-white py-3 px-4 rounded-xl hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 transition-all duration-200 font-medium text-sm"
              >
                Đặt lại mật khẩu
              </button>
               <button
                type="button"
                onClick={() => { setCurrentView('forgotPasswordEmail'); setError(''); setResetCode(''); setNewPassword(''); setConfirmPassword(''); }}
                className="w-full text-blue-600 py-3 px-4 rounded-xl hover:underline transition-all duration-200 font-medium text-sm"
              >
                Quay lại nhập email
              </button>
            </form>
          )}

        </div>

        {/* Right side - Background Image */}
        <div className="w-1/2 h-screen relative">
          <img
            src={bgImage}
            alt="Background"
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
            <div className="text-white text-center p-8">
              <h2 className="text-3xl font-bold mb-4">
                Chào mừng đến với eTax Portal
              </h2>
              <p className="text-lg">
                Hệ thống kê khai thuế điện tử hiện đại và tiện lợi
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default StartLogin;
