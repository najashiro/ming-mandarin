export const jerseys = ['#21866f', '#d45848', '#377cc3', '#df9c2e'];
export const outfits = [
  { id: '', name: 'Conjunto inicial', price: 0, color: '', line: 'Todos' },
  { id: 'blossom', name: 'Flor de cerezo', price: 10, color: '#e95e90', line: 'Chica' },
  { id: 'lilac', name: 'Amanecer lila', price: 15, color: '#9961d4', line: 'Chica' },
  { id: 'sea', name: 'Azul de Pekín', price: 10, color: '#129ee1', line: 'Chico' },
  { id: 'night', name: 'Noche de gala', price: 15, color: '#363463', line: 'Chico' },
  { id: 'panda', name: 'Panda', price: 50, color: '#f6f0da', line: 'Especial' },
  { id: 'jade', name: 'Dragón de Jade', price: 30, color: '#119e79', line: 'Especial' },
];
export function kit(avatar: number, id?: string) {
  return outfits.find((o) => o.id === id)?.color || jerseys[avatar] || jerseys[0];
}
