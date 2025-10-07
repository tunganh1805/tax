-- Database Schema for eTax Portal Permission System

-- 1. Permissions Table
  CREATE TABLE "E_TAX"."PERMISSIONS" 
   (	"PERMISSION_ID" NUMBER DEFAULT "E_TAX"."ISEQ$$_75817".nextval NOT NULL ENABLE, 
	"NAME" VARCHAR2(100 BYTE) NOT NULL ENABLE, 
	"DESCRIPTION" VARCHAR2(500 BYTE), 
	"MODULE" VARCHAR2(50 BYTE) NOT NULL ENABLE, 
	"ACTION_NAME" VARCHAR2(50 BYTE) NOT NULL ENABLE, 
	"RESOURCES" VARCHAR2(100 BYTE) NOT NULL ENABLE, 
	"IS_ACTIVE" NUMBER(1,0) DEFAULT 1, 
	"CREATED_AT" DATE DEFAULT SYSDATE, 
	"UPDATED_AT" DATE
   ) SEGMENT CREATION DEFERRED 
  PCTFREE 10 PCTUSED 40 INITRANS 1 MAXTRANS 255 
 NOCOMPRESS LOGGING
  TABLESPACE "USERS" ;

-- 2. Roles Table
CREATE TABLE E_TAX.roles (
    role_id NUMBER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name VARCHAR2(100) NOT NULL UNIQUE,
    description VARCHAR2(500),
    is_active NUMBER(1) DEFAULT 1,
    created_at TIMESTAMP DEFAULT SYSTIMESTAMP,
    updated_at TIMESTAMP DEFAULT SYSTIMESTAMP
);

-- 3. Role Permissions (Many-to-Many)
CREATE TABLE E_TAX.role_permissions (
    role_permission_id NUMBER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    role_id NUMBER NOT NULL,
    permission_id NUMBER NOT NULL,
    created_at TIMESTAMP DEFAULT SYSTIMESTAMP,
    CONSTRAINT fk_role_permissions_role FOREIGN KEY (role_id)
        REFERENCES E_TAX.roles(role_id) ON DELETE CASCADE,
    CONSTRAINT fk_role_permissions_permission FOREIGN KEY (permission_id)
        REFERENCES E_TAX.permissions(permission_id) ON DELETE CASCADE,
    CONSTRAINT uk_role_permission UNIQUE (role_id, permission_id)
);

-- 4. Update Users Table (add new columns)
CREATE TABLE E_TAX.users (
    "USER_ID"  NUMBER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    "USERNAME" VARCHAR2(50 BYTE) NOT NULL ENABLE, 
	"PASSWORD" VARCHAR2(255 BYTE) NOT NULL ENABLE, 
	"FULL_NAME" VARCHAR2(100 BYTE) NOT NULL ENABLE, 
	"EMAIL" VARCHAR2(100 BYTE) NOT NULL ENABLE, 
	"PHONE" VARCHAR2(20 BYTE), 
	"ROLE" VARCHAR2(20 BYTE) NOT NULL ENABLE, 
	"STATUS" VARCHAR2(20 BYTE) NOT NULL ENABLE, 
	"CREATED_DATE" DATE DEFAULT SYSDATE, 
	"UPDATED_DATE" DATE, 
	"LAST_LOGIN_AT" TIMESTAMP (6), 
	"LOGIN_ATTEMPTS" NUMBER DEFAULT 0, 
	"LOCKED_UNTIL" TIMESTAMP (6)
);

-- 5. User Roles (Many-to-Many)
CREATE TABLE E_TAX.user_roles (
    user_role_id NUMBER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id NUMBER NOT NULL,
    role_id NUMBER NOT NULL,
    assigned_by NUMBER NOT NULL,
    assigned_at TIMESTAMP DEFAULT SYSTIMESTAMP,
    expires_at TIMESTAMP,
    CONSTRAINT fk_user_roles_user FOREIGN KEY (user_id) REFERENCES E_TAX.users(user_id) ON DELETE CASCADE,
    CONSTRAINT fk_user_roles_role FOREIGN KEY (role_id) REFERENCES E_TAX.roles(role_id) ON DELETE CASCADE,
    CONSTRAINT fk_user_roles_assigned_by FOREIGN KEY (assigned_by) REFERENCES E_TAX.users(user_id),
    CONSTRAINT uk_user_role UNIQUE (user_id, role_id)
);

-- 6. Audit Logs Table
CREATE TABLE E_TAX.audit_logs (
    audit_log_id NUMBER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id NUMBER NOT NULL,
    action_name  VARCHAR2(100) NOT NULL,
    resource_type VARCHAR2(50) NOT NULL,
    resource_id VARCHAR2(100),
    details CLOB,
    ip_address VARCHAR2(45),
    created_at TIMESTAMP DEFAULT SYSTIMESTAMP,
    CONSTRAINT fk_audit_logs_user FOREIGN KEY (user_id) REFERENCES E_TAX.users(user_id)
);

-- 7. Role Requests Table
CREATE TABLE E_TAX.role_requests (
    role_request_id NUMBER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id NUMBER NOT NULL,
    role_id NUMBER NOT NULL,
    reason VARCHAR2(500) NOT NULL,
    requested_by NUMBER NOT NULL,
    status VARCHAR2(20) DEFAULT 'PENDING',
    approved_by NUMBER,
    approved_at TIMESTAMP,
    comments VARCHAR2(500),
    requested_at TIMESTAMP DEFAULT SYSTIMESTAMP,
    CONSTRAINT fk_role_requests_user FOREIGN KEY (user_id) REFERENCES E_TAX.users(user_id),
    CONSTRAINT fk_role_requests_role FOREIGN KEY (role_id) REFERENCES E_TAX.roles(role_id),
    CONSTRAINT fk_role_requests_requested_by FOREIGN KEY (requested_by) REFERENCES E_TAX.users(user_id),
    CONSTRAINT fk_role_requests_approved_by FOREIGN KEY (approved_by) REFERENCES E_TAX.users(user_id)
);

-- 8. User Sessions Table
CREATE TABLE E_TAX.user_sessions (
    user_session_id NUMBER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id NUMBER NOT NULL,
    session_token VARCHAR2(255) NOT NULL UNIQUE,
    ip_address VARCHAR2(45),
    user_agent VARCHAR2(500),
    created_at TIMESTAMP DEFAULT SYSTIMESTAMP,
    expires_at TIMESTAMP NOT NULL,
    is_active NUMBER(1) DEFAULT 1,
    CONSTRAINT fk_user_sessions_user FOREIGN KEY (user_id) REFERENCES E_TAX.users(user_id)
);

-- Create indexes for better performance
CREATE INDEX idx_permissions_module ON E_TAX.permissions(module);
CREATE INDEX idx_permissions_resource ON E_TAX.permissions(resources);
CREATE INDEX idx_roles_name ON E_TAX.roles(name);
CREATE INDEX idx_users_status ON E_TAX.users(status);
CREATE INDEX idx_users_username ON E_TAX.users(username);
CREATE INDEX idx_users_email ON E_TAX.users(email);
CREATE INDEX idx_audit_logs_user_id ON E_TAX.audit_logs(user_id);
CREATE INDEX idx_audit_logs_created_at ON E_TAX.audit_logs(created_at);
CREATE INDEX idx_user_sessions_token ON E_TAX.user_sessions(session_token);
CREATE INDEX idx_user_sessions_user_id ON E_TAX.user_sessions(user_id);

-- Insert default permissions
-- User Management
INSERT INTO E_TAX.permissions (name, description, module, action_name, resources)
VALUES ('user.create', 'Create new users', 'USER_MANAGEMENT', 'CREATE', 'users');

INSERT INTO E_TAX.permissions (name, description, module, action_name, resources)
VALUES ('user.read', 'View user information', 'USER_MANAGEMENT', 'READ', 'users');

INSERT INTO E_TAX.permissions (name, description, module, action_name, resources)
VALUES ('user.update', 'Update user information', 'USER_MANAGEMENT', 'UPDATE', 'users');

INSERT INTO E_TAX.permissions (name, description, module, action_name, resources)
VALUES ('user.delete', 'Delete users', 'USER_MANAGEMENT', 'DELETE', 'users');

INSERT INTO E_TAX.permissions (name, description, module, action_name, resources)
VALUES ('user.reset_password', 'Reset user password', 'USER_MANAGEMENT', 'UPDATE', 'users');

INSERT INTO E_TAX.permissions (name, description, module, action_name, resources)
VALUES ('user.lock_unlock', 'Lock or unlock user accounts', 'USER_MANAGEMENT', 'UPDATE', 'users');

-- Role Management
INSERT INTO E_TAX.permissions (name, description, module, action_name, resources)
VALUES ('role.create', 'Create new roles', 'ROLE_MANAGEMENT', 'CREATE', 'roles');

INSERT INTO E_TAX.permissions (name, description, module, action_name, resources)
VALUES ('role.read', 'View role information', 'ROLE_MANAGEMENT', 'READ', 'roles');

INSERT INTO E_TAX.permissions (name, description, module, action_name, resources)
VALUES ('role.update', 'Update role information', 'ROLE_MANAGEMENT', 'UPDATE', 'roles');

INSERT INTO E_TAX.permissions (name, description, module, action_name, resources)
VALUES ('role.delete', 'Delete roles', 'ROLE_MANAGEMENT', 'DELETE', 'roles');

INSERT INTO E_TAX.permissions (name, description, module, action_name, resources)
VALUES ('role.assign', 'Assign roles to users', 'ROLE_MANAGEMENT', 'UPDATE', 'roles');

-- Tax Management
INSERT INTO E_TAX.permissions (name, description, module, action_name, resources)
VALUES ('tax.read', 'View tax information', 'TAX_MANAGEMENT', 'READ', 'tax_data');

INSERT INTO E_TAX.permissions (name, description, module, action_name, resources)
VALUES ('tax.create', 'Create tax records', 'TAX_MANAGEMENT', 'CREATE', 'tax_data');

INSERT INTO E_TAX.permissions (name, description, module, action_name, resources)
VALUES ('tax.update', 'Update tax records', 'TAX_MANAGEMENT', 'UPDATE', 'tax_data');

INSERT INTO E_TAX.permissions (name, description, module, action_name, resources)
VALUES ('tax.delete', 'Delete tax records', 'TAX_MANAGEMENT', 'DELETE', 'tax_data');

INSERT INTO E_TAX.permissions (name, description, module, action_name, resources)
VALUES ('tax.export', 'Export tax data', 'TAX_MANAGEMENT', 'EXPORT', 'tax_data');

INSERT INTO E_TAX.permissions (name, description, module, action_name, resources)
VALUES ('tax.import', 'Import tax data', 'TAX_MANAGEMENT', 'IMPORT', 'tax_data');

-- Company Management
INSERT INTO E_TAX.permissions (name, description, module, action_name, resources)
VALUES ('company.read', 'View company information', 'COMPANY_MANAGEMENT', 'READ', 'companies');

INSERT INTO E_TAX.permissions (name, description, module, action_name, resources)
VALUES ('company.create', 'Create new companies', 'COMPANY_MANAGEMENT', 'CREATE', 'companies');

INSERT INTO E_TAX.permissions (name, description, module, action_name, resources)
VALUES ('company.update', 'Update company information', 'COMPANY_MANAGEMENT', 'UPDATE', 'companies');

INSERT INTO E_TAX.permissions (name, description, module, action_name, resources)
VALUES ('company.delete', 'Delete companies', 'COMPANY_MANAGEMENT', 'DELETE', 'companies');

-- Report Management
INSERT INTO E_TAX.permissions (name, description, module, action_name, resources)
VALUES ('report.read', 'View reports', 'REPORT_MANAGEMENT', 'READ', 'reports');

INSERT INTO E_TAX.permissions (name, description, module, action_name, resources)
VALUES ('report.create', 'Create reports', 'REPORT_MANAGEMENT', 'CREATE', 'reports');

INSERT INTO E_TAX.permissions (name, description, module, action_name, resources)
VALUES ('report.export', 'Export reports', 'REPORT_MANAGEMENT', 'EXPORT', 'reports');

-- System Settings
INSERT INTO E_TAX.permissions (name, description, module, action_name, resources)
VALUES ('settings.read', 'View system settings', 'SYSTEM_SETTINGS', 'READ', 'settings');

INSERT INTO E_TAX.permissions (name, description, module, action_name, resources)
VALUES ('settings.update', 'Update system settings', 'SYSTEM_SETTINGS', 'UPDATE', 'settings');


-- Insert default roles
INSERT INTO E_TAX.roles (name, description) 
VALUES ('Super Admin', 'Full system access with all permissions');

INSERT INTO E_TAX.roles (name, description) 
VALUES ('Admin', 'Administrative access with most permissions');

INSERT INTO E_TAX.roles (name, description) 
VALUES ('Manager', 'Management level access for tax and company data');

INSERT INTO E_TAX.roles (name, description) 
VALUES ('User', 'Standard user access for basic operations');

INSERT INTO E_TAX.roles (name, description) 
VALUES ('Viewer', 'Read-only access to view data');



-- Assign permissions to Super Admin role
INSERT INTO E_TAX.role_permissions (role_id, permission_id)
SELECT r.role_id, p.permission_id
FROM E_TAX.roles r, E_TAX.permissions p
WHERE r.name = 'Super Admin';

-- Assign permissions to Admin role
INSERT INTO E_TAX.role_permissions (role_id, permission_id)
SELECT r.role_id, p.permission_id
FROM E_TAX.roles r, E_TAX.permissions p
WHERE r.name = 'Admin' 
AND p.name NOT IN ('settings.update');

-- Assign permissions to Manager role
INSERT INTO E_TAX.role_permissions (role_id, permission_id)
SELECT r.role_id, p.permission_id
FROM E_TAX.roles r, E_TAX.permissions p
WHERE r.name = 'Manager' 
AND p.name IN (
    'user.read', 'tax.read', 'tax.create', 'tax.update', 'tax.export',
    'company.read', 'company.create', 'company.update',
    'report.read', 'report.create', 'report.export'
);

-- Assign permissions to User role
INSERT INTO E_TAX.role_permissions (role_id, permission_id)
SELECT r.role_id, p.permission_id
FROM E_TAX.roles r, E_TAX.permissions p
WHERE r.name = 'User' 
AND p.name IN (
    'tax.read', 'tax.create', 'tax.update',
    'company.read',
    'report.read'
);

-- Assign permissions to Viewer role
INSERT INTO E_TAX.role_permissions (role_id, permission_id)
SELECT r.role_id, p.permission_id
FROM E_TAX.roles r, E_TAX.permissions p
WHERE r.name = 'Viewer' 
AND p.name IN (
    'tax.read', 'company.read', 'report.read'
);

-- Create a default admin user (password: admin123)
INSERT INTO E_TAX.users (username, email, full_name, password, status,role) VALUES
('admin', 'admin@etax.com', 'System Administrator', '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewdBPj/RK.s5uO.G', 'ACTIVE','Super Admin');

-- Assign Super Admin role to admin user
INSERT INTO E_TAX.user_roles (user_id, role_id, assigned_by)
SELECT u.user_id, r.role_id, u.user_id
FROM E_TAX.users u, E_TAX.roles r
WHERE u.username = 'admin' AND r.name = 'Super Admin';

COMMIT; 