import React, { useEffect, useId, useRef, useState } from 'react';
import { IonIcon } from '@ionic/react';
import { alertCircleOutline, chevronDownOutline } from 'ionicons/icons';
import { TradeInput } from '../models/Transaction';
import { formatDate, formatMoney, formatNumber, formatSignedMoney, pnlClass } from '../utils/format';
import { logoColor } from '../utils/logoColor';

const TYPE_LABELS = { buy: 'Alış', sell: 'Satış', opening: 'Açılış' };

interface TradeRowProps {
  trade: TradeInput;
  /** Shown on sales only, and only in the expandable row. */
  realizedPnl?: number;
  /** Without onEdit and onDelete the row is plain: it does not open (CSV preview). */
  onEdit?: () => void;
  onDelete?: () => void;
  /** Disables both buttons while any ledger request is running. */
  busy?: boolean;
  /** This row is the one being deleted. */
  deleting?: boolean;
  /** Why this row could not be deleted. */
  error?: string;
}

/** One trade as a list item. Must be placed inside a <ul>. */
const TradeRow: React.FC<TradeRowProps> = ({ trade, realizedPnl, onEdit, onDelete, busy, deleting, error }) => {
  // Filtering can unmount a row and bring it back during or after a failed delete; the reason must stay readable.
  const [open, setOpen] = useState(Boolean(error || deleting));
  const mainId = useId();
  const detailId = useId();
  const errorRef = useRef<HTMLDivElement>(null);
  const deleteRef = useRef<HTMLButtonElement>(null);
  const wasDeleting = useRef(false);
  const expandable = Boolean(onEdit || onDelete);

  // Only when a delete fails in front of the user: a row that comes back with an old error must not move the page or the focus.
  useEffect(() => {
    if (error && !deleting && wasDeleting.current) {
      // Disabling "Sil" drops its focus to the body. Focus anywhere else means the user has moved on, e.g. to the search field.
      const active = document.activeElement;
      if (!active || active === document.body || active === deleteRef.current) {
        deleteRef.current?.focus({ preventScroll: true });
        errorRef.current?.scrollIntoView({ block: 'nearest' });
      }
    }
    wasDeleting.current = Boolean(deleting);
  }, [error, deleting]);
  // A row being deleted stays open: if the server refuses, the reason appears inside it.
  const toggle = () => { if (!deleting) setOpen(value => !value); };

  const summary = (
    <>
      <span className="home-logo" style={{ background: logoColor(trade.symbol) }} aria-hidden="true">{trade.symbol.slice(0, 2)}</span>
      <span className="trade-row-body">
        <span className="trade-row-top">
          <span className="trade-row-title">
            <b>{trade.symbol}</b>
            <span className="trade-type">{TYPE_LABELS[trade.type]}</span>
            {expandable && <IonIcon icon={chevronDownOutline} aria-hidden="true" />}
          </span>
          <span className="trade-row-amount">{formatMoney(trade.quantity * trade.price)}</span>
        </span>
        <span className="trade-row-sub">
          <span>{formatNumber(trade.quantity)} adet × <span className="tx-nowrap">{formatMoney(trade.price)}</span></span>
          <span className="trade-row-side">{formatDate(trade.date)}</span>
        </span>
        {!expandable && <span className="trade-row-sub"><span>Komisyon</span><span className="trade-row-side">{formatMoney(trade.fee)}</span></span>}
        {expandable && trade.type === 'sell' && <span className="trade-row-sub"><span>Gerçekleşen K/Z</span><span className={`trade-row-side ${pnlClass(realizedPnl)}`}>{formatSignedMoney(realizedPnl)}</span></span>}
      </span>
    </>
  );

  if (!expandable) return <li className="trade-row"><div className="trade-row-line">{summary}</div></li>;

  return (
    <li className="trade-row">
      <button type="button" id={mainId} className="trade-row-line trade-row-main" aria-expanded={open} aria-controls={detailId} onClick={toggle}>{summary}</button>
      <div id={detailId} className={`trade-row-detail${open ? ' is-open' : ''}`}><div>
        <div className="trade-row-sub"><span>Komisyon</span><span className="trade-row-side">{formatMoney(trade.fee)}</span></div>
        <div className="trade-row-buttons">
          {onEdit && <button type="button" className="tx-btn" aria-describedby={mainId} disabled={busy} onClick={onEdit}>Düzenle</button>}
          {onDelete && <button ref={deleteRef} type="button" className="tx-btn" aria-describedby={mainId} disabled={busy} onClick={onDelete}>{deleting ? 'Siliniyor…' : 'Sil'}</button>}
        </div>
        {error && <div ref={errorRef} role="alert" className="tx-message tx-message-error"><IonIcon icon={alertCircleOutline} aria-hidden="true" /><p>{error}</p></div>}
      </div></div>
    </li>
  );
};

export default TradeRow;
