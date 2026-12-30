'use client';

import { lazy, Suspense, useState, useSyncExternalStore } from 'react';
import { Checkout } from './Checkout';
import type { Club } from './club';
import { catalog, inWardrobe, lookFor, quote, sections, tryOn, validOutfit, type Slot } from './outfits';
import './atelier.css';

const Model = lazy(() => import('./OutfitPreview'));
const collections = ['Conjuntos', 'Prendas', 'Armario'] as const;
type Collection = (typeof collections)[number];

export function Atelier({ club }: { club: Club }) {
  const { wallet } = useSyncExternalStore(club.subscribe, club.get, club.get);
  const current = validOutfit(wallet.outfit) ? wallet.outfit : '';
  const [pick, setPick] = useState(current);
  const [collection, setCollection] = useState<Collection>('Conjuntos');
  const [line, setLine] = useState('Todo');
  const [slot, setSlot] = useState<Exclude<Slot, 'set'>>('top');
  const [checkout, setCheckout] = useState(false);
  const order = quote(pick, wallet.owned)!;
  const preview = lookFor(pick);
  const available = wallet.coins >= order.price;
  const choices = catalog.filter((item) => {
    if (collection === 'Conjuntos') return item.slot === 'set' && (line === 'Todo' || item.line === line);
    if (collection === 'Armario') return inWardrobe(item.id, wallet.owned);
    return item.slot === slot;
  });
  function choose(part: Slot, id: string) {
    const off = part !== 'set' && preview[part]?.id === id;
    setPick(tryOn(pick, part, off ? '' : id));
  }
  if (checkout && available && order.price > 0) {
    return (
      <Checkout
        kind="shop"
        avatar={club.me.avatar}
        price={order.price}
        onAccept={() => {
          club.wear(pick);
          setCheckout(false);
        }}
        onClose={() => setCheckout(false)}
      />
    );
  }
  return (
    <div className="mw-atelier">
      <div className="cl-choice" role="group" aria-label="Colección">
        {collections.map((label) => (
          <button
            key={label}
            aria-pressed={collection === label}
            onClick={() => {
              setCollection(label);
              if (label === 'Armario') setPick(current);
            }}
          >
            {label}
          </button>
        ))}
      </div>
      {collection === 'Conjuntos' ? (
        <div className="ma-filter" role="group" aria-label="Tipo de conjunto">
          {['Todo', 'Chica', 'Chico', 'Especial'].map((f) => (
            <button key={f} aria-pressed={line === f} onClick={() => setLine(f)}>
              {f}
            </button>
          ))}
        </div>
      ) : collection === 'Prendas' ? (
        <label className="ma-kind">
          Combinar
          <select
            aria-label="Tipo de prenda"
            value={slot}
            onChange={(e) => setSlot(e.target.value as typeof slot)}
          >
            {Object.entries(sections).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
      ) : (
        <div className="ma-kind">
          <span>Mis compras</span>
          <strong>{choices.length - 1}</strong>
        </div>
      )}
      <div className="cl-shop">
        <div className="cl-fitting">
          <Suspense fallback={<small>Preparando probador…</small>}>
            <Model avatar={club.me.avatar} outfit={pick} back={collection === 'Prendas' && slot === 'bag'} />
          </Suspense>
          <small>↔ Gira con el dedo</small>
        </div>
        <div className="cl-items" key={collection + slot + line}>
          {collection === 'Prendas' && (
            <button onClick={() => choose(slot, '')} aria-pressed={!preview[slot]}>
              <i className="ma-empty" />
              <span>
                Original<small>De tu conjunto</small>
              </span>
            </button>
          )}
          {choices.map((o) => {
            const selected = o.slot === 'set' ? pick === o.id : preview[o.slot]?.id === o.id;
            const owned =
              inWardrobe(o.id, wallet.owned) || !o.price || (o.id === 'bear' && preview.set?.id === 'panda');
            return (
              <button key={o.id} aria-pressed={selected} onClick={() => choose(o.slot, o.id)}>
                <i style={{ background: o.color || '#fbdd92' }} />
                <span>
                  {o.name}
                  <small>
                    {selected && pick === current
                      ? 'Puesto'
                      : owned
                        ? o.price === 0
                          ? 'Gratis'
                          : 'En tu armario'
                        : '¥' + o.price}
                  </small>
                </span>
              </button>
            );
          })}
        </div>
      </div>
      <div className="ma-summary">
        <span>
          {order.items.length
            ? order.items.length === 1
              ? '1 compra nueva'
              : order.items.length + ' compras nuevas'
            : 'Tu combinación'}
        </span>
        <button disabled={current === pick} onClick={() => setPick(current)}>
          Restablecer
        </button>
      </div>
      <button
        className="mw-social-primary"
        disabled={pick === current || !available}
        onClick={() => (order.price > 0 ? setCheckout(true) : club.wear(pick))}
      >
        {current === pick
          ? 'Ya lo llevas puesto'
          : !available
            ? 'Te faltan ¥' + (order.price - wallet.coins)
            : order.price === 0
              ? 'Ponerme este conjunto'
              : 'Comprar y vestir · ¥' + order.price}
      </button>
    </div>
  );
}
