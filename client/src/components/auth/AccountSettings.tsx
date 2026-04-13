import { useRef, useState } from "react";
import { useAuth } from "../../context/AuthContext";

interface Props {
  onClose: () => void;
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export function AccountSettings({ onClose }: Props) {
  const { user, updateProfile, deleteAccount } = useAuth();
  const fileRef = useRef<HTMLInputElement>(null);

  const [displayName, setDisplayName] = useState(user?.displayName ?? "");
  const [avatarPreview, setAvatarPreview] = useState<string | null>(user?.avatar ?? null);
  const [avatarData, setAvatarData] = useState<string | null | undefined>(undefined);
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState<string | null>(null);

  const [password, setPassword] = useState("");
  const [confirmText, setConfirmText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const hasProfileChanges =
    displayName !== (user?.displayName ?? "") || avatarData !== undefined;

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setSaveMsg("Image must be under 2 MB");
      return;
    }
    const dataUrl = await fileToDataUrl(file);
    setAvatarPreview(dataUrl);
    setAvatarData(dataUrl);
    setSaveMsg(null);
  };

  const removeAvatar = () => {
    setAvatarPreview(null);
    setAvatarData(null);
    setSaveMsg(null);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaveMsg(null);
    try {
      await updateProfile({
        displayName: displayName.trim() || null,
        ...(avatarData !== undefined ? { avatar: avatarData } : {}),
      });
      setAvatarData(undefined);
      setSaveMsg("Saved!");
    } catch (err) {
      setSaveMsg((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (confirmText !== "DELETE") return;
    setError(null);
    setBusy(true);
    try {
      await deleteAccount(password);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Account Settings</h2>
          <button className="modal-close" onClick={onClose}>&times;</button>
        </div>

        <div className="modal-body">
          <form className="profile-form" onSubmit={handleSaveProfile}>
            <div className="avatar-section">
              <div
                className="avatar-picker"
                onClick={() => fileRef.current?.click()}
              >
                {avatarPreview ? (
                  <img src={avatarPreview} alt="avatar" className="avatar-img" />
                ) : (
                  <span className="avatar-placeholder">
                    {(user?.displayName ?? user?.username ?? "?")[0].toUpperCase()}
                  </span>
                )}
                <div className="avatar-overlay">Change</div>
              </div>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                hidden
                onChange={handleAvatarChange}
              />
              {avatarPreview && (
                <button type="button" className="link" onClick={removeAvatar}>
                  Remove avatar
                </button>
              )}
            </div>

            <div className="account-info">
              <div className="info-row">
                <span className="info-label">Username</span>
                <span className="info-value">@{user?.username}</span>
              </div>
            </div>

            <label className="profile-field">
              Display name
              <input
                type="text"
                value={displayName}
                onChange={(e) => {
                  setDisplayName(e.target.value);
                  setSaveMsg(null);
                }}
                placeholder="Enter a display name"
                maxLength={64}
              />
            </label>

            <div className="profile-save-row">
              {saveMsg && (
                <span className={saveMsg === "Saved!" ? "form-success-inline" : "form-error-inline"}>
                  {saveMsg}
                </span>
              )}
              <button
                type="submit"
                className="btn-primary"
                disabled={saving || !hasProfileChanges}
              >
                {saving ? "\u2026" : "Save changes"}
              </button>
            </div>
          </form>

          <div className="danger-zone">
            <h3>Danger Zone</h3>
            <p>Once you delete your account, there is no going back. All your messages will be removed.</p>

            {!showConfirm ? (
              <button
                className="btn-danger"
                onClick={() => setShowConfirm(true)}
              >
                Delete my account
              </button>
            ) : (
              <form className="delete-form" onSubmit={handleDelete}>
                <label>
                  Password
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    required
                    autoFocus
                  />
                </label>
                <label>
                  Type <strong>DELETE</strong> to confirm
                  <input
                    type="text"
                    value={confirmText}
                    onChange={(e) => setConfirmText(e.target.value)}
                    placeholder="DELETE"
                    required
                  />
                </label>
                {error && <div className="form-error">{error}</div>}
                <div className="delete-actions">
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => {
                      setShowConfirm(false);
                      setPassword("");
                      setConfirmText("");
                      setError(null);
                    }}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="btn-danger"
                    disabled={busy || confirmText !== "DELETE" || !password}
                  >
                    {busy ? "\u2026" : "Permanently delete"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
