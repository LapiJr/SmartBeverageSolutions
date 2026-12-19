// One-time menu update of 19 December 2026, applied to the menu saved in the admin portal
// (see runMigrations in api.mjs). Every step sets an exact result, so running it twice
// changes nothing.
//   - Hot drinks and teas 20 cents more expensive (coffee supplements unchanged)
//   - Cold drinks: Ice Latte / Americano 6.00, Ice Mocca 6.00, Ice Matcha 6.70
//   - Juices: no Smoothie
//   - "Bites & Snacks": Bites (the planks) removed, the section is now "Snacks"
//   - Cakes & Pies: no Hazelnut Cake
//   - Sandwiches: no Filet American
//   - "Drink of the Season" is now called "Seasonal"
export const MENU_UPDATE_ID = 'menu-2026-12-19';

const HOT_DRINK_PRICES = {
  'coffee': 3.9, 'americano': 3.9, 'espresso': 3.5, 'double espresso': 4.5,
  'espresso macchiato': 3.8, 'double espresso macchiato': 4.8, 'cortado': 3.8, 'cappuccino': 4.1,
  'latte macchiato': 4.4, 'flat white': 5.1, 'hot chocolate milk': 4.7, 'mocca': 5.9,
  'chai latte': 5.2, 'matcha latte': 6.2, 'tea (organic)': 4.1, 'fresh ginger tea': 4.9, 'fresh mint tea': 4.9,
};

const NEW_ICED = [
  { name: 'Ice Latte / Americano', price: 6, desc: null },
  { name: 'Ice Mocca', price: 6, desc: null },
  { name: 'Ice Matcha', price: 6.7, desc: { en: 'strawberry syrup optional', nl: 'eventueel met aardbeiensiroop' } },
];

const key = (s) => String(s || '').trim().toLowerCase();
const removeItems = (cat, names) => {
  const drop = new Set(names.map(key));
  for (const g of cat.groups || []) g.items = (g.items || []).filter((i) => !drop.has(key(i.name)));
};

export function applyMenuUpdate(input) {
  const menu = JSON.parse(JSON.stringify(input));
  const cats = menu.categories || [];
  const byId = (id) => cats.find((c) => c.id === id);

  // Hot drinks: exact new prices
  const hot = byId('hot-drinks');
  if (hot) {
    for (const g of hot.groups || []) {
      for (const item of g.items || []) {
        const price = HOT_DRINK_PRICES[key(item.name)];
        if (price !== undefined) item.price = price;
      }
    }
  }

  // Cold drinks: the three iced drinks, right after Ice Tea
  const cold = byId('cold-drinks');
  if (cold && cold.groups && cold.groups.length) {
    removeItems(cold, NEW_ICED.map((i) => i.name));
    const iced = cold.groups.find((g) => key(g.title && g.title.en) === 'iced') || cold.groups[0];
    const at = iced.items.findIndex((i) => key(i.name) === 'ice tea');
    iced.items.splice(at >= 0 ? at + 1 : iced.items.length, 0, ...JSON.parse(JSON.stringify(NEW_ICED)));
  }

  // Juices: no smoothie
  const juices = byId('juices');
  if (juices) for (const g of juices.groups || []) g.items = (g.items || []).filter((i) => !key(i.name).startsWith('smoothie'));

  // Bites & Snacks: remove the Bites group, keep Snacks as its own section
  const bites = byId('bites');
  if (bites) {
    bites.groups = (bites.groups || []).filter((g) => key(g.title && g.title.en) !== 'bites');
    if (bites.groups.length === 1) bites.groups[0].title = null, bites.groups[0].note = null;
    bites.title = { en: 'Snacks', nl: 'Snacks' };
    bites.nav = { en: 'Snacks', nl: 'Snacks' };
    bites.note = null;
  }

  const cakes = byId('cakes');
  if (cakes) removeItems(cakes, ['Hazelnut Cake']);
  const sandwiches = byId('sandwiches');
  if (sandwiches) removeItems(sandwiches, ['Filet American']);

  // "Drink of the Season" is now "Seasonal"
  for (const c of cats) {
    if (key(c.title && c.title.en) === 'drink of the season' || c.id === 'drink-of-the-season') {
      c.title = { en: 'Seasonal', nl: 'Seasonal' };
      c.nav = { en: 'Seasonal', nl: 'Seasonal' };
    }
  }
  return menu;
}
