package services

// emptyToNull converts an empty string to nil for SQL nullable columns
func emptyToNull(s string) interface{} {
	if s == "" {
		return nil
	}
	return s
}
