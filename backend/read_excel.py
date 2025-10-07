import pandas as pd
import numpy as np
import json
import os

def read_tax_declarations():
    try:
        # Kiểm tra file Excel tồn tại
        excel_file = 'DSToKhaiThue.xlsx'
        if not os.path.exists(excel_file):
            print(f"Không tìm thấy file {excel_file}")
            return None

        # Đọc file Excel, bỏ qua 2 hàng đầu
        df = pd.read_excel(excel_file, skiprows=2)
        
        if df.empty:
            print("File Excel không có dữ liệu")
            return None

        # Lưu trữ kết quả
        tax_data = []  # Danh sách các loại tờ khai và tờ khai của chúng
        
        current_type = None
        current_type_data = None
        
        for index, row in df.iterrows():
            # Kiểm tra nếu cột A có giá trị
            if pd.notna(row.iloc[0]):
                # Nếu chỉ có cột A có giá trị, đây là loại tờ khai mới
                if all(pd.isna(row.iloc[1:])):
                    # Nếu đã có loại tờ khai trước đó, thêm vào danh sách
                    if current_type_data:
                        tax_data.append(current_type_data)
                    
                    current_type = row.iloc[0]
                    current_type_data = {
                        "id": len(tax_data) + 1,
                        "name": current_type,
                        "declarations": []
                    }
                # Nếu có giá trị ở các cột A, B, C, D, đây là chi tiết tờ khai
                elif all(pd.notna(row.iloc[0:4])):
                    if current_type_data is None:
                        print("Lỗi: Gặp tờ khai trước khi có loại tờ khai")
                        continue
                        
                    tax_detail = {
                        "id": len(current_type_data["declarations"]) + 1,
                        "code": str(row.iloc[0]).strip(),
                        "name": str(row.iloc[1]).strip(),
                        "period": str(row.iloc[2]).strip(),
                        "description": str(row.iloc[3]).strip()
                    }
                    current_type_data["declarations"].append(tax_detail)
        
        # Thêm loại tờ khai cuối cùng vào danh sách
        if current_type_data:
            tax_data.append(current_type_data)
        
        if not tax_data:
            print("Không tìm thấy dữ liệu tờ khai nào")
            return None

        # Lưu vào file JSON
        output_file = 'tax_declarations.json'
        with open(output_file, 'w', encoding='utf-8') as f:
            json.dump(tax_data, f, ensure_ascii=False, indent=2)
        
        print(f"\nĐã xuất dữ liệu ra file {output_file}")
        print(f"Tổng số loại tờ khai: {len(tax_data)}")
        total_declarations = sum(len(tax_type["declarations"]) for tax_type in tax_data)
        print(f"Tổng số tờ khai: {total_declarations}")
        
        return tax_data
        
    except Exception as e:
        print(f"Có lỗi xảy ra: {str(e)}")
        return None

if __name__ == "__main__":
    result = read_tax_declarations()
    if result is None:
        print("Không thể đọc dữ liệu từ file Excel") 