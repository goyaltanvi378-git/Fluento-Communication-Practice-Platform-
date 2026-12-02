import { useEffect, useState } from 'react';
import { Copy } from 'lucide-react';
import { Avatar, EmptyState, Modal } from './ui/Misc';
import { friendApi } from '../services';
import { assetUrl, errorMessage } from '../services/api';
import { copyText } from '../utils/helpers';
import { useToast } from '../context/ToastContext';

/** Invite dialog: copy a link and send real in-app invitations to your friends. */
export default function InviteModal({ open, onClose, link, title = 'Invite friends', onInvite }) {
  const toast = useToast();
  const [friends, setFriends] = useState(null);
  const [error, setError] = useState('');
  const [invited, setInvited] = useState([]);
  const [busy, setBusy] = useState(null);

  useEffect(() => {
    if (!open) return;
    setError('');
    friendApi.list().then((r) => setFriends(r.friends)).catch((e) => setError(errorMessage(e)));
  }, [open]);

  const copy = async () => {
    const ok = await copyText(link);
    if (ok) toast.success('Invitation link copied!'); else toast.error('Could not copy. Please copy it manually.');
  };

  const invite = async (f) => {
    setBusy(f.id);
    try {
      await onInvite([f.id]);
      setInvited((l) => [...l, f.id]);
      toast.success(`Invitation sent to ${f.name}.`);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={title}>
      <div className="col">
        {link && (
          <div className="row">
            <input className="input" readOnly value={link} aria-label="Invitation link" onFocus={(e) => e.target.select()} />
            <button type="button" className="btn btn-icon" onClick={copy} aria-label="Copy link"><Copy size={16} /></button>
          </div>
        )}
        {error && <p className="err small" style={{ color: 'var(--danger)' }}>{error}</p>}
        {friends === null && !error && <p className="muted small">Loading your friends...</p>}
        {friends && friends.length === 0 && <EmptyState title="No friends yet" text="Add friends first, or share the link above." />}
        {friends && friends.map((f) => (
          <div key={f.id} className="list-item">
            <Avatar name={f.name} src={assetUrl(f.profileImage)} online={f.online} size="sm" />
            <div className="grow bold small">{f.name}</div>
            <button type="button" className="btn btn-sm" disabled={invited.includes(f.id) || busy === f.id} onClick={() => invite(f)}>{invited.includes(f.id) ? 'Invited' : busy === f.id ? '...' : 'Invite'}</button>
          </div>
        ))}
      </div>
    </Modal>
  );
}
