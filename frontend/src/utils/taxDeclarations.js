// Import dữ liệu từ file JSON
import taxData from '../../../backend/tax_declarations.json';

// Hàm lấy tất cả các loại tờ khai
export const getAllTaxTypes = () => {
    return taxData.map(type => ({
        id: type.id,
        name: type.name
    }));
};

// Hàm lấy tất cả các tờ khai
export const getAllTaxDeclarations = () => {
    return taxData.flatMap(type => 
        type.declarations.map(declaration => ({
            ...declaration,
            typeId: type.id,
            typeName: type.name
        }))
    );
};

// Hàm lấy tờ khai theo loại
export const getTaxDeclarationsByType = (typeId) => {
    const taxType = taxData.find(type => type.id === typeId);
    return taxType ? taxType.declarations : [];
};

// Hàm tìm kiếm tờ khai theo từ khóa
export const searchTaxDeclarations = (keyword) => {
    const searchTerm = keyword.toLowerCase();
    return taxData.flatMap(type => 
        type.declarations
            .filter(declaration => 
                declaration.code.toLowerCase().includes(searchTerm) ||
                declaration.name.toLowerCase().includes(searchTerm) ||
                declaration.description.toLowerCase().includes(searchTerm)
            )
            .map(declaration => ({
                ...declaration,
                typeId: type.id,
                typeName: type.name
            }))
    );
};

// Hàm lọc tờ khai theo nhiều tiêu chí
export const filterTaxDeclarations = (filters) => {
    return taxData.flatMap(type => {
        // Lọc theo loại tờ khai
        if (filters.typeId && type.id !== filters.typeId) {
            return [];
        }

        return type.declarations
            .filter(declaration => {
                // Lọc theo kỳ kê khai
                if (filters.period && declaration.period !== filters.period) {
                    return false;
                }
                
                // Lọc theo từ khóa tìm kiếm
                if (filters.keyword) {
                    const searchTerm = filters.keyword.toLowerCase();
                    if (!declaration.code.toLowerCase().includes(searchTerm) &&
                        !declaration.name.toLowerCase().includes(searchTerm) &&
                        !declaration.description.toLowerCase().includes(searchTerm)) {
                        return false;
                    }
                }
                
                return true;
            })
            .map(declaration => ({
                ...declaration,
                typeId: type.id,
                typeName: type.name
            }));
    });
}; 