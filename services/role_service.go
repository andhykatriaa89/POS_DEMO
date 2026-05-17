package services

import (
	"fmt"
	"pos-desktop/database"
)

type RoleService struct{}

func NewRoleService() *RoleService {
	return &RoleService{}
}

// GetAllRoles returns all available roles
func (s *RoleService) GetAllRoles() ([]database.Role, error) {
	rows, err := database.DB.Query("SELECT id, name, permissions, is_system FROM roles WHERE id != 99 ORDER BY id ASC")
	if err != nil {
		return nil, fmt.Errorf("failed to query roles: %w", err)
	}
	defer rows.Close()

	var roles []database.Role
	for rows.Next() {
		var r database.Role
		err := rows.Scan(&r.ID, &r.Name, &r.Permissions, &r.IsSystem)
		if err != nil {
			return nil, fmt.Errorf("failed to scan role: %w", err)
		}
		roles = append(roles, r)
	}
	
	if roles == nil {
		roles = []database.Role{}
	}
	return roles, nil
}

// CreateRole creates a new custom role
func (s *RoleService) CreateRole(name, permissions string) (database.Role, error) {
	var id int64
	err := database.DB.QueryRow(
		"INSERT INTO roles (name, permissions, is_system) VALUES ($1, $2, $3) RETURNING id", 
		name, permissions, 0,
	).Scan(&id)
	
	if err != nil {
		return database.Role{}, fmt.Errorf("failed to create role: %w", err)
	}

	return database.Role{
		ID:          id,
		Name:        name,
		Permissions: permissions,
		IsSystem:    false,
	}, nil
}

// UpdateRole updates permissions of an existing role
func (s *RoleService) UpdateRole(id int64, name, permissions string) error {
	var isSystem bool
	err := database.DB.QueryRow("SELECT is_system FROM roles WHERE id = $1", id).Scan(&isSystem)
	if err != nil {
		return fmt.Errorf("role not found")
	}

	// Owner role (ID 1) name shouldn't be changed if it's the system role
	if isSystem {
		_, err = database.DB.Exec("UPDATE roles SET permissions = $1 WHERE id = $2", permissions, id)
	} else {
		_, err = database.DB.Exec("UPDATE roles SET name = $1, permissions = $2 WHERE id = $3", name, permissions, id)
	}
	
	if err != nil {
		return fmt.Errorf("failed to update role: %w", err)
	}
	return nil
}

// DeleteRole removes a custom role
func (s *RoleService) DeleteRole(id int64) error {
	var isSystem bool
	err := database.DB.QueryRow("SELECT is_system FROM roles WHERE id = $1", id).Scan(&isSystem)
	if err != nil {
		return fmt.Errorf("role not found")
	}

	if isSystem {
		return fmt.Errorf("system roles cannot be deleted")
	}

	_, err = database.DB.Exec("DELETE FROM roles WHERE id = $1", id)
	if err != nil {
		return fmt.Errorf("failed to delete role: %w", err)
	}
	return nil
}
