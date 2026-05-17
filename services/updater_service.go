package services

import (
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"time"

	"github.com/minio/selfupdate"
)

// Version will be injected at build time via -ldflags
var Version = "v0.0.0-dev"

// UpdateInfo holds information about an available update
type UpdateInfo struct {
	Available      bool   `json:"available"`
	CurrentVersion string `json:"current_version"`
	LatestVersion  string `json:"latest_version"`
	DownloadURL    string `json:"download_url"`
	ReleaseNotes   string `json:"release_notes"`
	PublishedAt    string `json:"published_at"`
	FileSize       int64  `json:"file_size"`
}

// GitHubRelease represents a GitHub release API response
type GitHubRelease struct {
	TagName     string          `json:"tag_name"`
	Name        string          `json:"name"`
	Body        string          `json:"body"`
	PublishedAt string          `json:"published_at"`
	Assets      []GitHubAsset   `json:"assets"`
}

type GitHubAsset struct {
	Name               string `json:"name"`
	BrowserDownloadURL string `json:"browser_download_url"`
	URL                string `json:"url"`
	Size               int64  `json:"size"`
}

// UpdaterService handles application auto-updates
type UpdaterService struct {
	// GitHub repository info
	Owner string
	Repo  string
	// Optional: GitHub Personal Access Token for private repos
	Token string
}

// NewUpdaterService creates a new UpdaterService
func NewUpdaterService() *UpdaterService {
	return &UpdaterService{
		Owner: "andhykatriaa89",
		Repo:  "PK-POS",
		Token: os.Getenv("GITHUB_TOKEN"),
	}
}

// GetCurrentVersion returns the current application version
func (u *UpdaterService) GetCurrentVersion() string {
	return Version
}

// CheckForUpdate checks GitHub releases for a newer version
func (u *UpdaterService) CheckForUpdate() (UpdateInfo, error) {
	info := UpdateInfo{
		CurrentVersion: Version,
	}

	url := fmt.Sprintf("https://api.github.com/repos/%s/%s/releases/latest", u.Owner, u.Repo)

	req, err := http.NewRequest("GET", url, nil)
	if err != nil {
		return info, fmt.Errorf("failed to create request: %w", err)
	}

	req.Header.Set("Accept", "application/vnd.github.v3+json")
	req.Header.Set("User-Agent", "PK-POS-Updater")

	// Use token for private repos
	if u.Token != "" {
		req.Header.Set("Authorization", "token "+u.Token)
	}

	client := &http.Client{Timeout: 15 * time.Second}
	resp, err := client.Do(req)
	if err != nil {
		return info, fmt.Errorf("failed to check for updates: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != 200 {
		body, _ := io.ReadAll(resp.Body)
		return info, fmt.Errorf("GitHub API returned status %d: %s", resp.StatusCode, string(body))
	}

	var release GitHubRelease
	if err := json.NewDecoder(resp.Body).Decode(&release); err != nil {
		return info, fmt.Errorf("failed to parse release info: %w", err)
	}

	info.LatestVersion = release.TagName
	info.ReleaseNotes = release.Body
	info.PublishedAt = release.PublishedAt

	// Compare versions (strip 'v' prefix for comparison)
	currentClean := strings.TrimPrefix(Version, "v")
	latestClean := strings.TrimPrefix(release.TagName, "v")

	if latestClean != currentClean && Version != "v0.0.0-dev" {
		info.Available = true
	}

	// Find the correct asset for Windows
	for _, asset := range release.Assets {
		if strings.Contains(strings.ToLower(asset.Name), "windows") ||
			strings.HasSuffix(strings.ToLower(asset.Name), ".exe") {
			if u.Token != "" {
				info.DownloadURL = asset.URL
			} else {
				info.DownloadURL = asset.BrowserDownloadURL
			}
			info.FileSize = asset.Size
			break
		}
	}

	// If no specific windows asset found, try the first .exe
	if info.DownloadURL == "" {
		for _, asset := range release.Assets {
			if strings.HasSuffix(strings.ToLower(asset.Name), ".exe") {
				if u.Token != "" {
					info.DownloadURL = asset.URL
				} else {
					info.DownloadURL = asset.BrowserDownloadURL
				}
				info.FileSize = asset.Size
				break
			}
		}
	}

	return info, nil
}

// ApplyUpdate downloads and applies the update
func (u *UpdaterService) ApplyUpdate(downloadURL string) error {
	if downloadURL == "" {
		return fmt.Errorf("download URL is empty")
	}

	req, err := http.NewRequest("GET", downloadURL, nil)
	if err != nil {
		return fmt.Errorf("failed to create download request: %w", err)
	}

	req.Header.Set("User-Agent", "PK-POS-Updater")

	// Use token for private repos (GitHub requires auth for release asset downloads on private repos)
	if u.Token != "" {
		req.Header.Set("Authorization", "token "+u.Token)
		req.Header.Set("Accept", "application/octet-stream")
	}

	client := &http.Client{
		Timeout: 10 * time.Minute, // Long timeout for large downloads
		CheckRedirect: func(req *http.Request, via []*http.Request) error {
			// S3 rejects requests with unknown Authorization headers
			req.Header.Del("Authorization")
			return nil
		},
	}
	resp, err := client.Do(req)
	if err != nil {
		return fmt.Errorf("failed to download update: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != 200 {
		body, _ := io.ReadAll(resp.Body)
		return fmt.Errorf("download failed with status %d: %s", resp.StatusCode, string(body))
	}

	// Apply the update using selfupdate (replaces the running binary)
	err = selfupdate.Apply(resp.Body, selfupdate.Options{})
	if err != nil {
		// If apply fails, try to rollback
		if rerr := selfupdate.RollbackError(err); rerr != nil {
			return fmt.Errorf("update failed and rollback also failed: %v, rollback: %v", err, rerr)
		}
		return fmt.Errorf("update failed (rolled back): %w", err)
	}

	return nil
}

// RestartApp restarts the application after an update
func (u *UpdaterService) RestartApp() error {
	executable, err := os.Executable()
	if err != nil {
		return fmt.Errorf("failed to get executable path: %w", err)
	}

	if runtime.GOOS == "windows" {
		// Write a temporary batch file that waits, then launches the new exe.
		// This avoids ALL stdin/stdout pipe issues that cause
		// "Input redirection is not supported" on Windows GUI apps.
		batPath := filepath.Join(os.TempDir(), "pk-pos-restart.bat")
		batContent := fmt.Sprintf("@echo off\r\nping 127.0.0.1 -n 3 >nul 2>&1\r\nstart \"\" \"%s\"\r\ndel \"%%~f0\"\r\n", executable)
		if err := os.WriteFile(batPath, []byte(batContent), 0644); err != nil {
			return fmt.Errorf("failed to write restart script: %w", err)
		}

		// Use os.StartProcess with no attached handles to fully detach
		attr := &os.ProcAttr{
			Dir:   filepath.Dir(executable),
			Files: []*os.File{nil, nil, nil}, // no stdin, stdout, stderr
		}
		_, err = os.StartProcess(batPath, []string{batPath}, attr)
		if err != nil {
			return fmt.Errorf("failed to restart: %w", err)
		}

		// Exit the current process so the new one takes over
		os.Exit(0)
	}

	return fmt.Errorf("restart not supported on %s", runtime.GOOS)
}

// SetToken sets the GitHub access token for private repository access
func (u *UpdaterService) SetToken(token string) {
	u.Token = token
}
