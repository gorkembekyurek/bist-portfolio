import React, { useEffect, useRef, useState } from 'react';
import { IonPage, IonHeader, IonToolbar, IonTitle, IonContent, IonButtons, IonBackButton, IonButton, IonSpinner, useIonViewWillEnter } from '@ionic/react';
import { useHistory, useLocation, useParams } from 'react-router';
import { ALL_SYMBOLS } from '../data/symbols';
import { TradeInput } from '../models/Transaction';
import { addTransaction, updateTransaction, loadHoldings, getTransaction } from '../services/portfolioStorage';
import { today } from '../services/csv';
import './TransactionsPage.css';
type TradeForm = Omit<TradeInput, 'quantity' | 'price' | 'fee'> & { quantity: string; price: string; fee: string };

const EditHoldingPage: React.FC = () => {
  const { id } = useParams<{ id?: string }>();
  const history = useHistory();
  const location = useLocation();
  const [form, setForm] = useState<TradeForm>({ symbol: '', type: 'buy', date: today(), quantity: '', price: '', fee: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [available, setAvailable] = useState<number | null>(null);
  const loadVersion = useRef(0);
  useEffect(() => () => { loadVersion.current++; }, []);
  useIonViewWillEnter(() => {
    const version = ++loadVersion.current;
    const query = new URLSearchParams(location.search);
    setError(''); setLoading(true);
    setForm({ symbol: query.get('symbol') || '', type: query.get('type') === 'sell' ? 'sell' : 'buy', date: today(), quantity: '', price: '', fee: '' });
    Promise.all([loadHoldings(), id ? getTransaction(id) : Promise.resolve(null)]).then(([holdings, trade]) => {
      if (version !== loadVersion.current) return;
      if (id) {
        if (!trade) throw new Error('İşlem bulunamadı.');
        setForm({ ...trade, quantity: String(trade.quantity), price: String(trade.price), fee: String(trade.fee) });
      }
      const symbol = query.get('symbol');
      setAvailable(holdings.find(h => h.symbol === symbol)?.quantity ?? null);
    }).catch(e => { if (version === loadVersion.current) setError(e.message); }).finally(() => { if (version === loadVersion.current) setLoading(false); });

  }, [id, location.search]);
  const save = async (event: React.FormEvent) => {
    event.preventDefault(); if (saving) return;
    setError(''); setSaving(true);
    try {
      const trade: TradeInput = { ...form, quantity: Number(form.quantity), price: Number(form.price), fee: Number(form.fee || 0) };
      if (id) await updateTransaction(id, trade); else await addTransaction(trade);
      history.replace('/transactions');
    } catch (e) { setError((e as Error).message); }
    finally { setSaving(false); }
  };
  return <IonPage><IonHeader><IonToolbar color="primary"><IonButtons slot="start"><IonBackButton defaultHref="/transactions" text="Geri" /></IonButtons><IonTitle>{id ? 'İşlemi düzenle' : 'Yeni işlem'}</IonTitle></IonToolbar></IonHeader>
    <IonContent scrollEvents><div className="ledger-page">
      <h1>{form.type === 'opening' ? 'Açılış bakiyesi' : id ? 'İşlem bilgileri' : 'Alış / satış kaydet'}</h1>
      <p className="muted">Komisyon tutarı maliyet ve kâr/zarara dahil edilir. Aynı günün işlemleri kayıt sırasıyla hesaplanır.</p>
      {form.type === 'opening' && <p className="notice">Bu kayıt eski portföyünden aktarıldı. Gerçek alış tarihi bilinmiyor; doğrulayabiliyorsan tarih ve maliyeti düzeltebilirsin.</p>}
      {loading ? <IonSpinner /> : <form onSubmit={save} className="trade-form">
        <label>İşlem türü<select value={form.type} disabled={saving || form.type === 'opening'} onChange={e => setForm({ ...form, type: e.target.value as TradeInput['type'] })}>
          <option value="buy">Alış</option><option value="sell">Satış</option>{form.type === 'opening' && <option value="opening">Açılış bakiyesi</option>}
        </select></label>
        <label>Sembol<input required maxLength={12} list="trade-symbols" value={form.symbol} onChange={e => setForm({ ...form, symbol: e.target.value.toUpperCase().trim() })} placeholder="THYAO" pattern="[A-Z0-9]{2,12}" /></label>
        <datalist id="trade-symbols">{ALL_SYMBOLS.map(s => <option key={s.code} value={s.code}>{s.name}</option>)}</datalist>
        <label>Tarih<input required type="date" min="1990-01-01" max={today()} value={form.date} onChange={e => setForm({ ...form, date: e.target.value })} /></label>
        <label>Adet / gram<input required type="number" min="0.00000001" step="any" value={form.quantity} onChange={e => setForm({ ...form, quantity: e.target.value })} /></label>
        {available !== null && <p className="muted">Güncel bakiye: {available.toLocaleString('tr-TR')}. Geçmiş tarihli satışlar o tarihteki bakiye ile kontrol edilir.</p>}
        <label>Birim fiyat (₺)<input required type="number" min="0.00000001" step="any" value={form.price} onChange={e => setForm({ ...form, price: e.target.value })} /></label>
        <label>Toplam komisyon (₺)<input type="number" min="0" step="any" placeholder="0" value={form.fee} onChange={e => setForm({ ...form, fee: e.target.value })} /></label>
        <div className="ledger-card"><span>{form.type === 'sell' ? 'Net satış tutarı' : 'Toplam maliyet'}</span><strong>{(Number(form.quantity) * Number(form.price) + (form.type === 'sell' ? -Number(form.fee) : Number(form.fee))).toLocaleString('tr-TR', { minimumFractionDigits: 2 })} ₺</strong></div>
        <button className="primary-button" type="submit" disabled={saving}>{saving ? 'Kaydediliyor…' : id ? 'Değişiklikleri kaydet' : 'İşlemi kaydet'}</button>
      </form>}
      {error && <p role="alert" className="error-message">{error}</p>}
      <IonButton fill="clear" routerLink="/transactions">İşlem geçmişine dön</IonButton>
    </div></IonContent></IonPage>;
};
export default EditHoldingPage;

