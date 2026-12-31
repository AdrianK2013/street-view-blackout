// Which holiday it is today, if any. Used for decorations in the game's own screens and the menu.
const Season = {
  now(d = new Date()) {
    const m = d.getMonth() + 1, day = d.getDate();
    if ((m === 12 && day >= 30) || (m === 1 && day <= 2)) return { id: 'newyear', text: 'Happy New Year!', icon: '🎆', show: 'fireworks' };
    if (m === 2 && day >= 12 && day <= 14) return { id: 'valentine', text: "Happy Valentine's Day!", icon: '💛', show: 'fall', bits: ['♥'], colors: ['#e0245e', '#fff', '#ff8fb1'] };
    if (m === 4 && day === 22) return { id: 'earth', text: 'Happy Earth Day!', icon: '🌍', show: 'fall', bits: ['🍃', '🌱'], colors: ['#fff'] };
    if (m === 10 && day >= 24) return { id: 'halloween', text: 'Happy Halloween!', icon: '🎃', show: 'fall', bits: ['🦇', '🎃'], colors: ['#fff'] };
    if (m === 12) return { id: 'winter', text: 'Happy holidays!', icon: '❄️', show: 'fall', bits: ['❄', '•'], colors: ['#fff', '#dff3ff'] };
    return null;
  }
};
