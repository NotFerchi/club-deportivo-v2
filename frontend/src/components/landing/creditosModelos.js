/**
 * Créditos de los modelos 3D (se muestran en el footer de la landing), con la licencia de cada uno.
 * Solo datos: el footer no debe importar three.js ni los GLB. Misma lista en docs/landing/creditos.md.
 * CC BY pide indicar si hubo cambios: todos se optimizaron (meshopt, texturas WebP) y algunos
 * se recolorearon con el color del área.
 */
const CC_BY = { nombre: 'CC BY 4.0', url: 'https://creativecommons.org/licenses/by/4.0/deed.es' };
const SKETCHFAB_STANDARD = { nombre: 'Sketchfab Standard', url: 'https://sketchfab.com/licenses' };

const MODELOS = [
  {
    titulo: 'BASKETBALL AND1 XCELERATE',
    autor: 'Mikhail Kadilnikov',
    urlAutor: 'https://sketchfab.com/MikhailKadilnikov',
    cambios: 'optimizado y con tinte de Torneos',
  },
  {
    titulo: 'Tails Magnum Mg.05',
    autor: 'TerraziCaio',
    urlAutor: 'https://sketchfab.com/TerraziCaio',
    licencia: SKETCHFAB_STANDARD,
    cambios: 'optimizado',
  },
  {
    titulo: 'Tennis Ball',
    autor: 'Tentrox',
    urlAutor: 'https://sketchfab.com/sudharsanme',
    cambios: 'optimizado',
  },
  {
    titulo: 'Golf club Iron',
    autor: 'real_slimshady',
    urlAutor: 'https://sketchfab.com/real_slimshady',
    cambios: 'optimizado',
  },
  {
    titulo: 'Golf Ball',
    autor: 'Scott VanArsdale',
    urlAutor: 'https://sketchfab.com/vanart',
    cambios: 'optimizado',
  },
];

export const CREDITOS_MODELOS = MODELOS.map((m) => ({ licencia: CC_BY, ...m }));
