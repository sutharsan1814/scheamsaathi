import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";

const EMPTY_PROFILE = {
  annual_income: "",
  family_size: "",
  occupation: "",
  gender: "",
  age: "",
  district: "",
};

export default function ProfilePage() {
  const [profile, setProfile] = useState(EMPTY_PROFILE);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function loadProfile() {
      try {
        const result = await api.getProfile();
        if (!cancelled) {
          setProfile({
            ...EMPTY_PROFILE,
            ...Object.fromEntries(
              Object.entries(result.profile || {}).map(([field, value]) => [
                field,
                value == null ? "" : String(value),
              ]),
            ),
          });
        }
      } catch (err) {
        if (!cancelled) setError(err.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    loadProfile();
    return () => {
      cancelled = true;
    };
  }, []);

  function updateField(event) {
    const { name, value } = event.target;
    setProfile((current) => ({ ...current, [name]: value }));
    setSaved(false);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setSaved(false);
    setSaving(true);
    const update = {
      ...profile,
      annual_income: profile.annual_income === "" ? null : Number(profile.annual_income),
      family_size: profile.family_size === "" ? null : Number(profile.family_size),
      age: profile.age === "" ? null : Number(profile.age),
      occupation: profile.occupation || null,
      gender: profile.gender || null,
      district: profile.district || null,
    };

    try {
      const result = await api.updateProfile(update);
      setProfile({
        ...EMPTY_PROFILE,
        ...Object.fromEntries(
          Object.entries(result.profile || {}).map(([field, value]) => [
            field,
            value == null ? "" : String(value),
          ]),
        ),
      });
      setSaved(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <main className="profile-state">Loading profile...</main>;

  return (
    <main className="profile-page">
      <header className="profile-header">
        <Link to="/chat" className="profile-back">← Back to chat</Link>
        <h1>Profile</h1>
        <p>Review and update your scheme details.</p>
      </header>
      <form className="profile-form" onSubmit={handleSubmit}>
        {error && <p className="profile-error" role="alert">{error}</p>}
        {saved && <p className="profile-success" role="status">Profile updated.</p>}

        <label className="profile-field">
          <span>Annual household income (₹)</span>
          <input type="number" min="0" name="annual_income" value={profile.annual_income} onChange={updateField} />
        </label>
        <label className="profile-field">
          <span>Family size</span>
          <input type="number" min="1" max="50" name="family_size" value={profile.family_size} onChange={updateField} />
        </label>
        <label className="profile-field">
          <span>Occupation</span>
          <select name="occupation" value={profile.occupation} onChange={updateField}>
            <option value="">Not provided</option>
            <option value="daily_wage">Daily wage</option>
            <option value="farmer">Farmer</option>
            <option value="student">Student</option>
            <option value="other">Other</option>
          </select>
        </label>
        <label className="profile-field">
          <span>Gender</span>
          <select name="gender" value={profile.gender} onChange={updateField}>
            <option value="">Not provided</option>
            <option value="male">Male</option>
            <option value="female">Female</option>
            <option value="other">Other</option>
          </select>
        </label>
        <label className="profile-field">
          <span>Age</span>
          <input type="number" min="0" max="120" name="age" value={profile.age} onChange={updateField} />
        </label>
        <label className="profile-field">
          <span>District</span>
          <input type="text" maxLength="60" name="district" value={profile.district} onChange={updateField} />
        </label>

        <button type="submit" className="profile-save" disabled={saving}>
          {saving ? "Saving..." : "Save profile"}
        </button>
      </form>
    </main>
  );
}
