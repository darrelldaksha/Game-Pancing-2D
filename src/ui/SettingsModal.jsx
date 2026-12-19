import { useState } from 'react';
import { decodeSaveCode, encodeSaveCode } from '../game/playerData.js';
import { CheckIcon, CopyIcon } from './icons.jsx';

async function copyText(text) {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* clipboard diblokir; coba cara lama */
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

export default function SettingsModal({ profile, onClose, onOpenReset, onImport, onToast }) {
  const [saveCode, setSaveCode] = useState('');
  const [importCode, setImportCode] = useState('');
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  const handleExport = async () => {
    let code = '';
    try {
      code = encodeSaveCode(profile);
    } catch {
      onToast('Gagal membuat kode Save Data.');
      return;
    }
    setSaveCode(code);
    const ok = await copyText(code);
    setCopied(ok);
    onToast(
      ok
        ? 'Kode Save Data berhasil disalin! Simpan di tempat aman.'
        : 'Clipboard diblokir. Salin kode secara manual dari kotak teks.'
    );
  };

  const handleImport = () => {
    const data = decodeSaveCode(importCode);
    if (!data) {
      setError('Kode Save Data tidak valid!');
      return;
    }
    setError('');
    onImport(data);
  };

  return (
    <div
      className="overlay overlay-top"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <section
        className="modal confirm settings-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-title"
      >
        <h2 id="settings-title">Pengaturan</h2>

        <div className="settings-block">
          <h3>Backup &amp; Pindah Data</h3>
          <p>Salin kode di bawah untuk memindahkan seluruh progres ke HP atau domain lain.</p>
          <div className="confirm-actions one">
            <button type="button" className="btn primary" onClick={handleExport}>
              {copied ? <CheckIcon size={14} /> : <CopyIcon size={14} />}
              Salin Kode Save Data
            </button>
          </div>
          {saveCode && (
            <textarea
              className="save-code"
              readOnly
              rows={3}
              value={saveCode}
              aria-label="Kode Save Data"
              onFocus={(e) => e.currentTarget.select()}
            />
          )}
        </div>

        <div className="settings-block">
          <h3>Muat Data (Restore)</h3>
          <textarea
            className="save-code"
            rows={3}
            placeholder="Tempel kode Save Data di sini..."
            value={importCode}
            aria-label="Tempel kode Save Data"
            onChange={(e) => {
              setImportCode(e.target.value);
              if (error) setError('');
            }}
          />
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <div className="confirm-actions one">
            <button
              type="button"
              className="btn primary"
              onClick={handleImport}
              disabled={!importCode.trim()}
            >
              Muat Data (Restore)
            </button>
          </div>
        </div>

        <div className="settings-block settings-danger">
          <h3>Restart Progress</h3>
          <p>Hapus semua progres dan mulai dari awal.</p>
          <div className="confirm-actions one">
            <button type="button" className="btn danger" onClick={onOpenReset}>
              ↺ Restart Progress
            </button>
          </div>
        </div>

        <div className="confirm-actions one">
          <button type="button" className="btn ghost" onClick={onClose}>
            Tutup
          </button>
        </div>
      </section>
    </div>
  );
}
