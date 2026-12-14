export function PortalLogo() {
  return (
    <div className="logo" role="img" aria-label="Bytzo">
      <span className="lg lg-b" />
      <span className="lg lg-f" />
      <span className="lg lg-t" />
    </div>
  )
}

export function LogoutModal({ open, roleLabel, onStay, onConfirm }) {
  if (!open) return null
  return (
    <div className="cx-ov" onClick={(e) => e.target === e.currentTarget && onStay()}>
      <div className="cx-box" role="dialog" aria-modal="true" aria-labelledby="loT">
        <h3 id="loT">Log out of Bytzo {roleLabel}?</h3>
        <p>You will need to sign in again to access your {roleLabel.toLowerCase()} account.</p>
        <div className="cx-acts">
          <button className="btn ghost" type="button" onClick={onStay}>
            Stay signed in
          </button>
          <button
            className="btn"
            type="button"
            style={{ background: 'var(--bad)' }}
            onClick={onConfirm}
          >
            Log out
          </button>
        </div>
      </div>
    </div>
  )
}

export function LogoutOverlay({ visible }) {
  if (!visible) return null
  return (
    <div className="bye" role="status">
      <div>
        <div className="ring" />
        <b>Logging you out…</b>
        <span>See you soon!</span>
      </div>
    </div>
  )
}
