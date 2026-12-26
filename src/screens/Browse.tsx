/**
 * Live TV, Movies and Series: the titles of one category, and a menu of categories beside or over them (Settings).
 * Live TV can also be a list with a preview.
 */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { isRtl, t, type Word } from '../i18n';
import { canMove, focusDefault, focusElement } from '../nav/focus';
import { useKeys } from '../nav/keys';
import { ORDERS, hasDates, inOrder, type Order } from '../order';
import { openItem, useRouter } from '../router';
import { ALL, FAVORITES, LATEST, isFavorite, itemsInCategory, sidebarCategories, togglePin, type CategoryEntry } from '../store/data';
import { getData, removeLatest, setData, sourceData, updateSourceData, useData } from '../store/store';
import type { Item, Kind } from '../types';
import { ChannelCard, PosterCard } from '../ui/Cards';
import { ChannelList } from '../ui/ChannelList';
import { Loading, Problem, activeLibrary, useAsync, useAutoFocus } from '../ui/common';
import { Focusable } from '../ui/Focusable';
import { CheckIcon, ClockIcon, HeartIcon, MenuIcon, OrderIcon, PinIcon } from '../ui/icons';
import { cardLook, channelCells, posterCells } from '../ui/sizes';
import { toast } from '../ui/toast';
import { VirtualGrid } from '../ui/VirtualGrid';

const COUNT: Record<Kind, Word> = { live: 'countLive', movie: 'countMovie', series: 'countSeries' };
const LOADING: Record<Kind, Word> = { live: 'loadingLive', movie: 'loadingMovie', series: 'loadingSeries' };
const BUILT_IN: Record<string, Word> = { [ALL]: 'all', [FAVORITES]: 'favorites', [LATEST]: 'latest' };

const nameOf = (c: CategoryEntry) => (c.builtIn ? t(BUILT_IN[c.id]) : c.name);

export function Browse({ kind, active }: { kind: Kind; active: boolean }) {
  const router = useRouter();
  const app = useData();
  const saved = sourceData(app);
  const catalog = useAsync(() => activeLibrary().catalog(kind), [kind]);
  const [chosen, setChosen] = useState<string>(() => saved.pinned[kind][0] ?? ALL);
  /**
   * Open at first. Moving over the categories changes nothing; pressing one shows it and puts the menu away.
   * Back, the arrow towards it, or its button bring it back.
   */
  const [menuOpen, setMenuOpen] = useState(true);
  const [focusRequest, setFocusRequest] = useState({ key: chosen, at: 0 });
  const [titleRequest, setTitleRequest] = useState<{ key: string; at: number } | null>(null);
  const [ordering, setOrdering] = useState(false);
  const screen = useRef<HTMLDivElement>(null);
  const main = useRef<HTMLDivElement>(null);
  const sidebar = useRef<HTMLDivElement>(null);
  /** The title that was selected when the menu opened. */
  const before = useRef<Element | null>(null);
  /** The title that was opened, to come back to. */
  const opened = useRef<string | null>(null);
  useAutoFocus(screen, active, !!catalog.data);

  // Latest moves what was played to its front, so the title may no longer be where it was left.
  useEffect(() => {
    if (!active || !opened.current) return;
    setTitleRequest({ key: opened.current, at: Date.now() });
    opened.current = null;
  }, [active]);

  const categories = useMemo(
    () => sidebarCategories(catalog.data?.categories ?? [], saved.pinned[kind]),
    [catalog.data, saved.pinned[kind]],
  );
  const counts = useMemo(() => {
    const map = new Map<string, number>();
    catalog.data?.items.forEach((i) => map.set(i.categoryId, (map.get(i.categoryId) ?? 0) + 1));
    return map;
  }, [catalog.data]);
  // Channels keep their numbers' order, and Latest is about what you opened last.
  const covers = app.categoryMenu === 'cover';
  const canOrder = kind !== 'live' && chosen !== LATEST;
  const dated = useMemo(() => hasDates(catalog.data?.items ?? []), [catalog.data]);
  const orders = ORDERS.filter((o) => dated || o === 'az' || o === 'za');
  const order = canOrder ? orders.find((o) => o === app.order[kind]) : undefined;
  const items = useMemo(
    () => inOrder(itemsInCategory(saved, kind, catalog.data?.items ?? [], chosen), order),
    [catalog.data, chosen, order, saved.favorites, saved.latest[kind]],
  );

  const closeOrders = () => {
    setOrdering(false);
    setTimeout(() => focusElement(screen.current?.querySelector('[data-menu="order"]')), 30);
  };
  /** Picking the order in use again goes back to the provider's own. */
  const pickOrder = (next: Order) => {
    setData({ ...getData(), order: { ...getData().order, [kind]: next === order ? undefined : next } });
    closeOrders();
  };
  useEffect(() => {
    if (!ordering) return;
    const timer = setTimeout(() => focusDefault(), 30);
    return () => clearTimeout(timer);
  }, [ordering]);

  const openMenu = () => {
    before.current = document.activeElement;
    setFocusRequest({ key: chosen, at: Date.now() });
    setMenuOpen(true);
  };
  const closeMenu = () => {
    setMenuOpen(false);
    setTimeout(() => {
      if (before.current?.isConnected && main.current?.contains(before.current)) focusElement(before.current);
      else focusDefault(main.current);
    }, 60);
  };
  useKeys((key) => {
    if (ordering) return key === 'back' && (closeOrders(), true);
    if (!catalog.data) return false;
    const [towards, away] = isRtl() ? ['right', 'left'] as const : ['left', 'right'] as const;
    // Beside the titles the arrows just go across; over them, the menu has to make way.
    if (menuOpen) return covers && key === away && !!sidebar.current?.contains(document.activeElement) && (closeMenu(), true);
    if (key === 'back') return openMenu(), true;
    // At the edge of the titles, the arrow goes on into the menu.
    if (key !== towards || !main.current?.contains(document.activeElement) || canMove(towards, main.current)) return false;
    return openMenu(), true;
  }, active);

  if (catalog.loading) return <Loading text={t(LOADING[kind])} />;
  if (catalog.error) {
    return <Problem message={catalog.error} onRetry={catalog.retry} onSettings={() => router.tab({ name: 'settings' })} />;
  }

  const countOf = (c: CategoryEntry) =>
    c.id === FAVORITES ? saved.favorites.filter((f) => f.kind === kind).length
    : c.id === LATEST ? saved.latest[kind].length
    : c.id === ALL ? catalog.data!.items.length
    : (counts.get(c.id) ?? 0);

  const choose = (id: string) => {
    before.current = null;
    setChosen(id);
    closeMenu();
  };

  const pin = (category: CategoryEntry) => {
    updateSourceData((s) => togglePin(s, kind, category.id));
    toast(t(category.pinned ? 'unpinned' : 'pinned', { name: category.name }));
    setFocusRequest({ key: category.id, at: Date.now() });
  };

  const current = categories.find((c) => c.id === chosen) ?? categories[0];

  const open = (item: Item) => {
    opened.current = item.id;
    openItem(router, item, kind === 'live' ? items : undefined);
  };

  const remove = (item: Item) => {
    const index = items.findIndex((i) => i.id === item.id);
    const neighbour = items[index + 1] ?? items[index - 1];
    removeLatest(item);
    toast(t('removedLatest', { name: item.name }));
    // Keep the focus where the removed card was.
    if (neighbour) setTitleRequest({ key: neighbour.id, at: Date.now() });
    else setTimeout(() => focusDefault(screen.current), 60);
  };
  const removable = chosen === LATEST;
  /** The menu takes its own part of the screen, so fewer titles fit next to it. */
  const beside = menuOpen && !covers;
  const asList = kind === 'live' && app.channelLayout === 'list';
  const categoryName = (item: Item) => categories.find((c) => c.id === item.categoryId)?.name ?? '';

  return (
    <div ref={screen}>
      {menuOpen && covers && <div class="scrim" onClick={closeMenu} />}
      {menuOpen && <div class={covers ? 'sidebar over' : 'sidebar'} ref={sidebar} data-column>
        <h3>{t('categories')}</h3>
        <VirtualGrid
          zone="categories"
          items={categories}
          keyOf={(c) => c.id}
          columns={1}
          cellWidth={covers ? 680 : 520}
          cellHeight={70}
          gapY={10}
          rows={10}
          focusRequest={focusRequest}
          render={(c) => (
            <Focusable
              class={c.id === chosen ? 'category chosen' : 'category'}
              current={c.id === chosen}
              onClick={() => choose(c.id)}
              onHold={c.builtIn ? undefined : () => pin(c)}
            >
              {c.id === FAVORITES && <HeartIcon />}
              {c.id === LATEST && <ClockIcon />}
              {c.pinned && <PinIcon />}
              <span>{nameOf(c)}</span>
              <small>{countOf(c)}</small>
            </Focusable>
          )}
        />
      </div>}

      <div class={`main${asList ? ' as-list' : ''}${beside ? ' beside' : ''}`} ref={main} data-column data-covered={menuOpen && covers ? '' : undefined}>
        <div class="main-head">
          {!beside && <Focusable class="chip icon-only" menu="categories" onClick={openMenu}><MenuIcon /></Focusable>}
          <h2>{nameOf(current)}</h2>
          <small>{t(COUNT[kind], { n: items.length })}</small>
          {!current.builtIn && (
            <Focusable class={current.pinned ? 'chip icon-only chosen' : 'chip icon-only'} onClick={() => pin(current)}>
              <PinIcon filled={current.pinned} />
            </Focusable>
          )}
          {canOrder && (
            <Focusable class={order ? 'chip order chosen' : 'chip order'} menu="order" onClick={() => setOrdering(true)}>
              <OrderIcon />
              {t(order ?? 'order')}
            </Focusable>
          )}
          {!asList && <span class="head-hint"><span>{t(removable ? 'latestHint' : 'holdHint')}</span></span>}
        </div>

        {items.length === 0 ? (
          <p class="empty">
            {t(chosen === FAVORITES ? 'noFavorites' : chosen === LATEST ? 'noLatest' : 'emptyCategory')}
          </p>
        ) : asList ? (
          <ChannelList key={chosen} items={items} narrow={beside} itemSize={app.itemSize} titleSize={app.titleSize} saved={saved} active={active} categoryName={categoryName}
            focusRequest={titleRequest} onOpen={open} onRemove={removable ? remove : undefined} />
        ) : kind === 'live' ? (
          <VirtualGrid
            key={chosen}
            zone="titles"
            items={items}
            keyOf={(i) => i.id}
            {...channelCells(app.itemSize, beside)}
            height={824}
            focusRequest={titleRequest}
            render={(item, index) => (
              <ChannelCard item={item} isFavorite={isFavorite(saved, item)} autoFocus={index === 0}
                onRemove={removable ? () => remove(item) : undefined} onOpen={() => open(item)} />
            )}
          />
        ) : (
          <VirtualGrid
            // A new order starts from the top.
            key={`${chosen} ${order}`}
            zone="titles"
            items={items}
            keyOf={(i) => i.id}
            {...posterCells(app.itemSize, cardLook(app), beside)}
            height={824}
            focusRequest={titleRequest}
            render={(item, index) => (
              <PosterCard item={item} isFavorite={isFavorite(saved, item)} autoFocus={index === 0}
                onRemove={removable ? () => remove(item) : undefined} onOpen={() => open(item)} />
            )}
          />
        )}
      </div>

      {ordering && (
        <div class="dialog" data-modal onClick={closeOrders}>
          <div class="order-menu" data-zone="orders" onClick={(event: MouseEvent) => event.stopPropagation()}>
            <h2>{t('order')}</h2>
            {orders.map((o, index) => (
              <Focusable key={o} class={o === order ? 'chip chosen' : 'chip'} autoFocus={order ? o === order : index === 0} onClick={() => pickOrder(o)}>
                <span>{t(o)}</span>
                {o === order && <CheckIcon />}
              </Focusable>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
