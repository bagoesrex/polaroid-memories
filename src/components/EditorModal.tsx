import { useState } from 'react';
import type { FormEvent } from 'react';
import type { GiftConfig } from '../types';
import { ModalBackdrop } from './ModalBackdrop';

interface EditorModalProps {
  config: GiftConfig;
  onSave: (newConfig: GiftConfig) => void;
  onClose: () => void;
}

export function EditorModal({
  config,
  onSave,
  onClose,
}: EditorModalProps) {
  const [recipient, setRecipient] = useState(config.recipient);
  const [sender, setSender] = useState(config.sender);
  const [stickyNote, setStickyNote] = useState(config.stickyNote);
  const [letterBody, setLetterBody] = useState(config.letterBody);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSave({
      ...config,
      recipient: recipient.trim() || config.recipient,
      sender: sender.trim() || config.sender,
      stickyNote: stickyNote.trim() || config.stickyNote,
      letterBody: letterBody.trim() || config.letterBody,
    });
  };

  return (
    <ModalBackdrop ariaLabel="Kustomisasi demo GiftKuy" onClose={onClose}>
      <form className="editor-card" onSubmit={handleSubmit}>
        <h2 className="editor-title">Kustomisasi Demo GiftKuy.id</h2>
        <p className="editor-sub">
          Ubah nama penerima, pengirim, dan isi surat untuk melihat bagaimana pengguna
          mengkustomisasi hadiah ini.
        </p>

        <div className="field">
          <label htmlFor="inputRecipient">Nama Penerima</label>
          <input
            id="inputRecipient"
            name="recipient"
            type="text"
            autoComplete="off"
            maxLength={32}
            value={recipient}
            onChange={(e) => setRecipient(e.target.value)}
            required
          />
        </div>

        <div className="field">
          <label htmlFor="inputSender">Nama Pengirim</label>
          <input
            id="inputSender"
            name="sender"
            type="text"
            autoComplete="off"
            maxLength={32}
            value={sender}
            onChange={(e) => setSender(e.target.value)}
            required
          />
        </div>

        <div className="field">
          <label htmlFor="inputSticky">Teks Sticky Note di Kamera</label>
          <input
            id="inputSticky"
            name="stickyNote"
            type="text"
            autoComplete="off"
            maxLength={40}
            value={stickyNote}
            onChange={(e) => setStickyNote(e.target.value)}
            required
          />
        </div>

        <div className="field">
          <label htmlFor="inputLetter">Isi Surat Rahasia</label>
          <textarea
            id="inputLetter"
            name="letterBody"
            autoComplete="off"
            value={letterBody}
            onChange={(e) => setLetterBody(e.target.value)}
            required
          />
        </div>

        <div className="editor-actions">
          <button
            type="button"
            className="ghost-btn"
            onClick={onClose}
          >
            Batal
          </button>
          <button type="submit" className="primary-btn">
            Terapkan
          </button>
        </div>
      </form>
    </ModalBackdrop>
  );
}
