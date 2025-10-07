import React from 'react';

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null, errorInfo: null };
  }

  static getDerivedStateFromError(error) {
    // Cập nhật state để render UI dự phòng
    return { hasError: true };
  }

  componentDidCatch(error, errorInfo) {
    // Ghi lại lỗi vào một dịch vụ báo cáo lỗi
    console.error("Uncaught error:", error, errorInfo);
    this.setState({
      error: error,
      errorInfo: errorInfo
    });
  }

  render() {
    if (this.state.hasError) {
      // Bạn có thể render bất kỳ UI dự phòng tùy chỉnh nào
      return (
        <div className="flex items-center justify-center h-screen bg-red-100">
          <div className="text-center p-8 bg-white rounded-xl shadow-lg">
            <h1 className="text-2xl font-bold text-red-700 mb-4">Đã xảy ra lỗi!</h1>
            <p className="text-gray-700 mb-2">Xin lỗi, đã có sự cố với ứng dụng.</p>
            <p className="text-gray-600 text-sm">Vui lòng thử lại sau hoặc liên hệ hỗ trợ nếu vấn đề vẫn tiếp diễn.</p>
            {/* <details className="mt-4 text-left text-gray-500 text-xs">
              <summary>Chi tiết lỗi</summary>
              <pre className="whitespace-pre-wrap break-words">{this.state.error && this.state.error.toString()}</pre>
              <pre className="whitespace-pre-wrap break-words">{this.state.errorInfo && this.state.errorInfo.componentStack}</pre>
            </details> */}
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary; 