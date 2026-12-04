// Each row defines a playable weapon. Meshes, icons and sound profiles are shared
// by family. The numbers describe the arcade simulation.
export const FAMILIES = Object.freeze({
  compact: { label: 'Compacta', icon: 'CP', model: 'compact', audio: 'light', animation: 'compact' },
  smg: { label: 'Subfusil', icon: 'SF', model: 'smg', audio: 'light', animation: 'short' },
  rifle: { label: 'Fusil', icon: 'FS', model: 'rifle', audio: 'medium', animation: 'long' },
  shotgun: { label: 'Escopeta', icon: 'ES', model: 'shotgun', audio: 'heavy', animation: 'long' },
  lmg: { label: 'Ametralladora', icon: 'AM', model: 'lmg', audio: 'medium', animation: 'heavy' },
  precision: { label: 'Precisión', icon: 'PR', model: 'precision', audio: 'heavy', animation: 'long' },
  special: { label: 'Especial', icon: 'EP', model: 'special', audio: 'pulse', animation: 'heavy' }
});

function family(type, rows) {
  return rows.map((row, variant) => {
    const [id, name, description, mode, damage, rate, spread, recoil, range,
      pellets, magSize, reserveSize, reload, price, boxWeight, upgradeName] = row;
    return Object.freeze({
      ...FAMILIES[type], id, name, description, type, variant, mode, damage, rate, spread,
      recoil, range, pellets, magSize, reserveSize, reload, price, boxWeight,
      upgrade: Object.freeze({
        name: upgradeName,
        damage: Math.round(damage * (type === 'shotgun' ? 1.46 : 1.58)),
        magSize: magSize + Math.ceil(magSize * .23),
        reserveSize: reserveSize + Math.ceil(reserveSize * .23),
        reload: Number((reload * .88).toFixed(2))
      })
    });
  });
}

export const WEAPONS = Object.freeze([
  ...family('compact', [
    ['ferro', 'Ferro 8', 'Pistola de guardia con munición inicial limitada.', 'semi', 36, .29, .016, .72, 29, 1, 8, 24, 1.15, 0, 1, 'Ferro Centinela'],
    ['lucero', 'Lucero 12', 'Compacta precisa con cargador amplio.', 'semi', 30, .23, .012, .57, 31, 1, 12, 72, 1.19, 460, 5, 'Lucero de Plata'],
    ['bronce', 'Bronce 6', 'Pocos disparos, alto impacto inicial.', 'semi', 63, .43, .021, 1.3, 37, 1, 6, 42, 1.6, 730, 3, 'Bronce Viejo'],
    ['aguja', 'Aguja 9', 'Compacta con baja dispersión en movimiento.', 'semi', 40, .31, .009, .67, 39, 1, 9, 63, 1.24, 720, 4, 'Aguja Blanca'],
    ['carbon', 'Carbón C', 'Respuesta rápida y retroceso contenido.', 'semi', 28, .19, .017, .54, 26, 1, 15, 75, 1.32, 680, 5, 'Carbón Vivo'],
    ['pluma', 'Pluma 20', 'Automática ligera para distancias cortas.', 'auto', 20, .12, .033, .62, 21, 1, 20, 100, 1.43, 780, 3, 'Pluma de Acero'],
    ['marea', 'Marea 10', 'Cargador corto y buena pegada a distancia media.', 'semi', 46, .32, .013, .86, 34, 1, 10, 60, 1.32, 750, 4, 'Marea Alta'],
    ['duende', 'Duende 5', 'Compacta lenta con gran alcance.', 'semi', 75, .52, .012, 1.36, 43, 1, 5, 35, 1.76, 850, 2, 'Duende Veloz']
  ]),
  ...family('smg', [
    ['faro', 'Faro 24', 'Automática dócil para sostener un pasillo.', 'auto', 24, .115, .028, .55, 34, 1, 24, 120, 1.48, 750, 6, 'Faro de Guardia'],
    ['chubasco', 'Chubasco', 'Ráfagas continuas muy rápidas a corta distancia.', 'auto', 19, .079, .040, .48, 24, 1, 32, 128, 1.65, 950, 4, 'Chubasco Negro'],
    ['andamio', 'Andamio 30', 'Cargador amplio y cadencia moderada.', 'auto', 27, .134, .025, .63, 33, 1, 30, 120, 1.59, 890, 5, 'Andamio Mayor'],
    ['brisa', 'Brisa 18', 'Compacto, de recarga corta y control fino.', 'auto', 23, .101, .021, .48, 33, 1, 18, 126, 1.25, 800, 5, 'Brisa del Puente'],
    ['junco', 'Junco 26', 'Disparo más fuerte con dispersión moderada.', 'auto', 34, .151, .029, .72, 37, 1, 26, 104, 1.65, 960, 4, 'Junco Firme'],
    ['cauce', 'Cauce K', 'Cargador largo para mantener presión.', 'auto', 21, .093, .030, .55, 30, 1, 38, 152, 1.95, 1200, 3, 'Cauce Desbordado']
  ]),
  ...family('rifle', [
    ['paso', 'Paso 16', 'Fusil de servicio económico y fácil de controlar.', 'semi', 40, .26, .011, .76, 50, 1, 16, 64, 1.63, 500, 6, 'Paso del Vigía'],
    ['viga', 'Viga 20', 'Fusil automático de ritmo moderado.', 'auto', 33, .164, .022, .68, 45, 1, 20, 100, 1.73, 1000, 5, 'Viga Maestra'],
    ['estero', 'Estero 22', 'Automático estable a distancia media.', 'auto', 30, .145, .017, .58, 49, 1, 22, 110, 1.68, 1080, 5, 'Estero Sombrío'],
    ['roque', 'Roque 12', 'Semiautomático pesado para blancos resistentes.', 'semi', 61, .34, .012, 1.05, 57, 1, 12, 72, 1.92, 1140, 4, 'Roque de Hierro'],
    ['trigal', 'Trigal 28', 'Buena reserva de munición para rondas largas.', 'auto', 33, .154, .024, .76, 47, 1, 28, 140, 2.04, 1250, 4, 'Trigal Dorado'],
    ['linde', 'Linde 14', 'Semiautomático con poca dispersión al apuntar.', 'semi', 54, .295, .008, .95, 59, 1, 14, 84, 1.72, 1130, 4, 'Linde de Ceniza'],
    ['coraza', 'Coraza 30', 'Automático potente con retroceso marcado.', 'auto', 39, .172, .028, 1.05, 53, 1, 30, 120, 2.18, 1350, 3, 'Coraza del Bastión'],
    ['arista', 'Arista 18', 'Fusil ligero para alternar precisión y velocidad.', 'auto', 27, .124, .015, .61, 43, 1, 18, 108, 1.54, 950, 5, 'Arista Azul']
  ]),
  ...family('shotgun', [
    ['dupla', 'Dupla 2', 'Dos disparos potentes, con recarga frecuente.', 'semi', 18, .53, .082, 1.28, 20, 6, 2, 32, 1.55, 450, 6, 'Dupla del Umbral'],
    ['porton', 'Portón 5', 'Disparo ancho para despejar entradas.', 'semi', 16, .57, .091, 1.2, 21, 8, 5, 40, 2.15, 1100, 4, 'Portón de Bronce'],
    ['granizo', 'Granizo 7', 'Ritmo más rápido y alcance reducido.', 'auto', 13, .31, .087, .88, 17, 6, 7, 42, 2.37, 1270, 3, 'Granizo Denso'],
    ['umbral', 'Umbral 4', 'Patrón más cerrado para aprovechar el alcance.', 'semi', 22, .64, .060, 1.34, 26, 5, 4, 36, 1.94, 1190, 4, 'Umbral de Piedra'],
    ['tambor', 'Tambor 10', 'Escopeta de alto volumen con recarga lenta.', 'auto', 12, .29, .096, 1.02, 16, 7, 10, 50, 2.65, 1460, 2, 'Tambor del Andén']
  ]),
  ...family('lmg', [
    ['ancla', 'Ancla 44', 'Cadencia constante y mucha munición por cargador.', 'auto', 31, .132, .027, .76, 50, 1, 44, 176, 2.6, 1500, 4, 'Ancla del Muelle'],
    ['piston', 'Pistón 56', 'Alto volumen a cambio de una recarga larga.', 'auto', 27, .106, .034, .89, 46, 1, 56, 168, 2.96, 1620, 3, 'Pistón Eterno'],
    ['yunque', 'Yunque 38', 'Cadencia pausada y daño contundente.', 'auto', 42, .185, .026, .98, 57, 1, 38, 152, 2.52, 1670, 3, 'Yunque Carmesí'],
    ['quicio', 'Quicio 48', 'Ametralladora equilibrada para defender corredores.', 'auto', 33, .145, .020, .71, 55, 1, 48, 192, 2.7, 1700, 3, 'Quicio Férreo'],
    ['cadena', 'Cadena 68', 'La mayor capacidad, con dispersión alta.', 'auto', 25, .096, .041, .89, 45, 1, 68, 204, 3.15, 1870, 2, 'Cadena del Subsuelo']
  ]),
  ...family('precision', [
    ['hito', 'Hito 5', 'Alta pegada y buena precisión al apuntar.', 'semi', 120, .77, .005, 1.55, 72, 1, 5, 35, 2.12, 1460, 4, 'Hito de la Cumbre'],
    ['ocaso', 'Ocaso 8', 'Seguimiento rápido de blancos a larga distancia.', 'semi', 90, .48, .006, 1.18, 66, 1, 8, 48, 1.91, 1530, 4, 'Ocaso Silente'],
    ['baliza', 'Baliza 3', 'Muy potente, con poco margen para fallar.', 'semi', 158, 1, .004, 1.68, 78, 1, 3, 27, 2.39, 1730, 3, 'Baliza del Horizonte']
  ]),
  ...family('special', [
    ['arco', 'Arco de Luz', 'Emisor compacto de pulsos rápidos.', 'auto', 36, .142, .014, .51, 35, 1, 18, 90, 1.77, 1950, 2, 'Arco Boreal'],
    ['nucleo', 'Núcleo Solar', 'Cada pulso se abre en cuatro haces cortos.', 'semi', 35, .62, .045, .85, 23, 4, 6, 42, 2.09, 2100, 2, 'Núcleo de Alba'],
    ['eco', 'Eco Prisma', 'Emisor de largo alcance con pulsos concentrados.', 'semi', 105, .52, .008, .78, 62, 1, 10, 50, 2.11, 2200, 1, 'Eco del Vacío']
  ])
]);

export const WEAPON_BY_ID = Object.freeze(Object.fromEntries(WEAPONS.map(weapon => [weapon.id, weapon])));
export const STARTER_ID = 'ferro';

export function createWeapon(id) {
  const spec = WEAPON_BY_ID[id];
  return { spec, mag: spec.magSize, reserve: spec.reserveSize, upgraded: false };
}

export function weaponStats(weapon) {
  return weapon.upgraded ? weapon.spec.upgrade : weapon.spec;
}

export function chooseSupply(inventory, random) {
  let total = 0;
  for (const spec of WEAPONS) {
    if (!inventory.some(weapon => weapon.spec.id === spec.id)) total += spec.boxWeight;
  }
  let roll = random() * total;
  for (const spec of WEAPONS) {
    if (inventory.some(weapon => weapon.spec.id === spec.id)) continue;
    roll -= spec.boxWeight;
    if (roll < 0) return spec;
  }
  return null;
}
