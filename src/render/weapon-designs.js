// Dirección de arte del arsenal. Cada fila describe una silueta de utilería de Terminal Cero.
// Las proporciones pertenecen al espacio de cámara del juego.
const rows = [
  // id, acabado, lomo, culata, alimentación, frente, visor, insignia, largo/ancho
  ['ferro','pavon','escalon','puño','talón','corto','alza','placa',1,1],
  ['lucero','níquel','espina','puño','extendida','aro','punto','estrella',1.06,.92],
  ['bronce','bronce','bóveda','puño','tambor','octavo','alza','pernos',.97,1.18],
  ['aguja','pizarra','cuña','puño','talón','aguja','hoja','canal',1.16,.84],
  ['carbon','grafito','caja','puño','corta','escudo','punto','ranuras',.91,1.06],
  ['pluma','salvia','puente','aro','extendida','jaula','hoja','alas',.94,.86],
  ['marea','azul','lomo','puño','corta','anillo','gancho','olas',1.06,1.05],
  ['duende','óxido','bóveda','puño','luna','corona','aro','pernos',1.22,.96],
  ['faro','salvia','escalon','hilo','recta','corto','punto','placa',.94,.92],
  ['chubasco','grafito','nervio','aro','curva','jaula','gancho','ranuras',.86,1.06],
  ['andamio','pizarra','puente','marco','recta','escudo','hoja','pernos',1.05,.98],
  ['brisa','arena','cuña','corta','talón','aro','punto','alas',.82,.86],
  ['junco','madera','lomo','madera','curva','anillo','aro','canal',1.10,.91],
  ['cauce','azul','bóveda','tubo','tambor','octavo','gancho','olas',.97,1.09],
  ['paso','madera','escalon','madera','corta','anillo','alza','placa',1,.95],
  ['viga','pavon','puente','marco','recta','escudo','aro','pernos',1.04,1.04],
  ['estero','azul','cuña','tubo','curva','jaula','punto','olas',.94,.91],
  ['roque','bronce','bóveda','hombro','corta','corona','aro','pernos',1.08,1.11],
  ['trigal','arena','espina','madera','curva','aguja','hoja','canal',1.06,.91],
  ['linde','pizarra','nervio','marco','luna','anillo','lente','alas',1.15,.86],
  ['coraza','óxido','caja','hombro','cajón','octavo','gancho','placa',.98,1.18],
  ['arista','níquel','cuña','hilo','recta','aro','punto','ranuras',.86,.86],
  ['dupla','madera','báscula','madera','bisagra','doble','perla','placa',.91,1.13],
  ['porton','bronce','escalon','hombro','tubular','bomba','hoja','pernos',1.08,1.08],
  ['granizo','pizarra','nervio','aro','cajón','jaula','gancho','ranuras',.90,1.00],
  ['umbral','óxido','báscula','marco','bisagra','vertical','aro','canal',1.16,.87],
  ['tambor','salvia','bóveda','corta','tambor','escudo','punto','olas',.94,1.17],
  ['ancla','pavon','puente','hombro','cajón','anillo','aro','placa',1.02,1.07],
  ['piston','bronce','nervio','tubo','luna','jaula','punto','canal',1.10,1.02],
  ['yunque','óxido','caja','madera','recta','octavo','gancho','pernos',.94,1.18],
  ['quicio','pizarra','espina','marco','cajón','aguja','lente','alas',1.14,.94],
  ['cadena','arena','puente','hilo','cinta','corona','hoja','ranuras',1.05,1.14],
  ['hito','madera','lomo','hombro','corta','aguja','larga','canal',1.12,.93],
  ['ocaso','grafito','cuña','marco','curva','anillo','lente','olas',.99,.90],
  ['baliza','níquel','puente','tubo','luna','octavo','doble lente','pernos',1.19,1.08],
  ['arco','azul','espina','aro','celda','horquilla','punto','arco',.94,.95],
  ['nucleo','bronce','bóveda','hombro','núcleo','eclipse','aro','sol',.87,1.19],
  ['eco','pizarra','cuña','marco','prisma','prisma','lente','prisma',1.08,.87]
];

export const WEAPON_DESIGNS = Object.freeze(Object.fromEntries(rows.map(([
  id, finish, body, stock, feed, front, sight, mark, length, width
]) => [id, Object.freeze({finish, body, stock, feed, front, sight, mark, length, width})])));
