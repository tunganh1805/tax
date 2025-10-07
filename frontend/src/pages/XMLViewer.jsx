import React, { useState, useRef } from 'react';
import { MdUpload, MdContentCopy, MdDownload, MdEdit, MdSave } from 'react-icons/md';
import { toast } from 'react-toastify';

const XMLViewer = () => {
  const [xmlContent, setXmlContent] = useState('');
  const [fileName, setFileName] = useState('');
  const [isValid, setIsValid] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editedContent, setEditedContent] = useState('');
  const fileInputRef = useRef(null);

  const handleFileUpload = (event) => {
    const file = event.target.files[0];
    if (!file) return;

    // Check file type
    if (!file.name.toLowerCase().endsWith('.xml')) {
      toast.error('Vui lòng chọn file XML');
      return;
    }

    setFileName(file.name);
    const reader = new FileReader();
    
    reader.onload = (e) => {
      const content = e.target.result;
      
      // Basic XML validation
      try {
        const parser = new DOMParser();
        const xmlDoc = parser.parseFromString(content, 'text/xml');
        
        // Check for parsing errors
        const parseError = xmlDoc.getElementsByTagName('parsererror');
        if (parseError.length > 0) {
          toast.error('File XML không đúng định dạng hoặc bị lỗi!');
          setIsValid(false);
          return;
        }

        // Check if XML has root element
        if (!xmlDoc.documentElement) {
          toast.error('File XML không có phần tử gốc!');
          setIsValid(false);
          return;
        }

        setXmlContent(content);
        setEditedContent(content);
        setIsValid(true);
        setIsEditing(false);
        toast.success('File XML đã được tải thành công!');
        
      } catch (error) {
        toast.error('File XML không đúng định dạng hoặc bị lỗi!');
        setIsValid(false);
      }
    };

    reader.onerror = () => {
      toast.error('Lỗi khi đọc file');
      setIsValid(false);
    };

    reader.readAsText(file);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
  };

  const handleDrop = (e) => {
    e.preventDefault();
    const files = e.dataTransfer.files;
    if (files.length > 0) {
      fileInputRef.current.files = files;
      handleFileUpload({ target: { files } });
    }
  };

  const copyToClipboard = async () => {
    try {
      const contentToCopy = isEditing ? editedContent : xmlContent;
      await navigator.clipboard.writeText(contentToCopy);
      toast.success('Đã copy nội dung XML vào clipboard!');
    } catch (error) {
      toast.error('Không thể copy vào clipboard');
    }
  };

  const downloadXML = () => {
    const contentToDownload = isEditing ? editedContent : xmlContent;
    const blob = new Blob([contentToDownload], { type: 'application/xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName || 'document.xml';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success('Đã tải xuống file XML!');
  };

  const startEditing = () => {
    setIsEditing(true);
    setEditedContent(xmlContent);
  };

  const saveChanges = () => {
    try {
      const parser = new DOMParser();
      const xmlDoc = parser.parseFromString(editedContent, 'text/xml');
      
      // Check for parsing errors
      const parseError = xmlDoc.getElementsByTagName('parsererror');
      if (parseError.length > 0) {
        toast.error('XML không hợp lệ! Vui lòng kiểm tra lại.');
        return;
      }

      // Check if XML has root element
      if (!xmlDoc.documentElement) {
        toast.error('XML không có phần tử gốc! Vui lòng kiểm tra lại.');
        return;
      }

      setXmlContent(editedContent);
      setIsEditing(false);
      toast.success('Đã lưu thay đổi thành công!');
    } catch (error) {
      toast.error('XML không hợp lệ! Vui lòng kiểm tra lại.');
    }
  };

  const cancelEditing = () => {
    setIsEditing(false);
    setEditedContent(xmlContent);
  };

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-800 mb-2">Mở file XML</h1>
        <p className="text-gray-600">Tải lên file XML để xem và chỉnh sửa</p>
      </div>

      {/* File Upload Area */}
      <div className="mb-6">
        <div
          className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center hover:border-blue-400 transition-colors"
          onDragOver={handleDragOver}
          onDrop={handleDrop}
        >
          <MdUpload className="mx-auto text-4xl text-gray-400 mb-4" />
          <p className="text-lg text-gray-600 mb-2">
            Kéo thả file XML vào đây hoặc click để chọn file
          </p>
          <input
            ref={fileInputRef}
            type="file"
            accept=".xml"
            onChange={handleFileUpload}
            className="hidden"
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            className="bg-blue-500 text-white px-6 py-2 rounded-lg hover:bg-blue-600 transition-colors"
          >
            Chọn file XML
          </button>
        </div>
      </div>

      {/* File Info */}
      {fileName && (
        <div className="mb-4 p-4 bg-gray-50 rounded-lg">
          <p className="text-sm text-gray-600">
            <strong>File:</strong> {fileName}
          </p>
          <p className="text-sm text-gray-600">
            <strong>Trạng thái:</strong> 
            <span className={`ml-2 ${isValid ? 'text-green-600' : 'text-red-600'}`}>
              {isValid ? 'Hợp lệ' : 'Có lỗi'}
            </span>
          </p>
        </div>
      )}

      {/* XML Content Viewer */}
      {xmlContent && isValid && (
        <div>
          <div className="flex justify-between items-center mb-3">
            <h3 className="text-lg font-semibold text-gray-800">Nội dung XML:</h3>
            <div className="flex gap-2">
              {!isEditing ? (
                <button
                  onClick={startEditing}
                  className="flex items-center gap-1 px-3 py-1 text-sm bg-yellow-500 text-white rounded hover:bg-yellow-600 transition-colors"
                  title="Edit XML content"
                >
                  <MdEdit size={16} />
                  Edit
                </button>
              ) : (
                <>
                  <button
                    onClick={saveChanges}
                    className="flex items-center gap-1 px-3 py-1 text-sm bg-green-500 text-white rounded hover:bg-green-600 transition-colors"
                    title="Save changes"
                  >
                    <MdSave size={16} />
                    Save
                  </button>
                  <button
                    onClick={cancelEditing}
                    className="flex items-center gap-1 px-3 py-1 text-sm bg-gray-500 text-white rounded hover:bg-gray-600 transition-colors"
                    title="Cancel editing"
                  >
                    Cancel
                  </button>
                </>
              )}
              <button
                onClick={copyToClipboard}
                className="flex items-center gap-1 px-3 py-1 text-sm bg-blue-500 text-white rounded hover:bg-blue-600 transition-colors"
                title="Copy XML content"
              >
                <MdContentCopy size={16} />
                Copy
              </button>
              <button
                onClick={downloadXML}
                className="flex items-center gap-1 px-3 py-1 text-sm bg-green-500 text-white rounded hover:bg-green-600 transition-colors"
                title="Download XML file"
              >
                <MdDownload size={16} />
                Download
              </button>
            </div>
          </div>
          
          {isEditing ? (
            <div className="bg-gray-200 border rounded-lg">
              <textarea
                value={editedContent}
                onChange={(e) => setEditedContent(e.target.value)}
                className="w-full h-[800px] p-6 text-lg font-mono border-0 focus:ring-0 resize-none text-black bg-gray-200"
                placeholder="Chỉnh sửa nội dung XML..."
              />
            </div>
          ) : (
            <div className="bg-gray-200 text-black p-6 rounded-lg overflow-auto h-[800px] border">
              <pre className="text-lg font-mono">
                {xmlContent}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default XMLViewer; 